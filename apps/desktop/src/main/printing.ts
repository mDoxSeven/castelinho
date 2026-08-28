import {
  buscarComandaComItens,
  buscarConfiguracaoPix,
  buscarImpressoraPorDestino,
  buscarJobParaEnviar,
  buscarMesaPorId,
  calcularResumoVendasCaixa,
  enfileirarImpressao,
  fixarIpFicha,
  lerConfiguracaoOuPadrao,
  lerIpFicha,
  listarJobsParaRetry,
  listarMovimentosCaixa,
  marcarEnviando,
  marcarFalhou,
  marcarImpresso,
  relatorioFechamentoDoDia,
  type SqliteDatabase,
} from "@castelinho/db";
import {
  enviarParaImpressoraRede,
  enviarParaImpressoraSerial,
  listarIpsLocais,
  montarFechamentoDoDia,
  montarFichaMesa,
  montarPixBRCode,
  montarReciboFechamento,
  montarRelatorioCaixa,
  montarViaCliente,
  montarViaCozinha,
  montarViaEntregador,
  type DadosEntrega,
} from "@castelinho/printing";
import type {
  CaixaSessao,
  DestinoImpressora,
  FechamentoComandaResultado,
  ImprimirResultado,
  TipoImpressao,
} from "@castelinho/shared";

const RETRY_INTERVALO_MS = 30_000;
const MAX_TENTATIVAS = 3;

let retryTimer: NodeJS.Timeout | null = null;

/**
 * Envia um job já enfileirado. Nunca lança: falha de rede é esperada no dia
 * a dia (impressora desligada, sem papel, fora da rede — seção 14), então só
 * atualiza o status do job pra fila decidir o retry.
 */
async function enviarJob(db: SqliteDatabase, jobId: number): Promise<boolean> {
  const job = buscarJobParaEnviar(db, jobId);
  if (!job) return false;

  if (job.impressoraTipoConexao === "serial") {
    if (job.impressoraCaminhoSerial == null) {
      marcarFalhou(db, jobId, "Impressora sem porta serial/Bluetooth configurada.");
      return false;
    }
  } else if (job.impressoraHost == null || job.impressoraPorta == null) {
    marcarFalhou(db, jobId, "Impressora sem host/porta configurados.");
    return false;
  }

  marcarEnviando(db, jobId);
  const resultado =
    job.impressoraTipoConexao === "serial"
      ? await enviarParaImpressoraSerial(job.impressoraCaminhoSerial!, job.conteudo)
      : await enviarParaImpressoraRede(job.impressoraHost!, job.impressoraPorta!, job.conteudo);
  if (resultado.ok) {
    marcarImpresso(db, jobId);
    return true;
  }
  marcarFalhou(db, jobId, resultado.erro ?? "Falha desconhecida ao imprimir.");
  return false;
}

async function imprimir(
  db: SqliteDatabase,
  destino: DestinoImpressora,
  tipo: TipoImpressao,
  comandaId: number | null,
  conteudo: Buffer,
): Promise<ImprimirResultado> {
  const impressora = buscarImpressoraPorDestino(db, destino);
  if (!impressora) {
    throw new Error(
      `Nenhuma impressora configurada para "${destino}". Configure em Configurações → Impressoras.`,
    );
  }

  const jobId = enfileirarImpressao(db, { impressoraId: impressora.id, comandaId, tipo, conteudo });
  const enviouAgora = await enviarJob(db, jobId);

  if (enviouAgora) {
    return { impresso: true };
  }
  return {
    impresso: false,
    mensagem: `A impressora "${impressora.nome}" não respondeu agora. O pedido ficou na fila e será reimpresso automaticamente.`,
  };
}

export function imprimirCozinha(db: SqliteDatabase, comandaId: number): Promise<ImprimirResultado> {
  const comanda = buscarComandaComItens(db, comandaId);
  return imprimir(db, "cozinha", "cozinha", comandaId, montarViaCozinha(comanda));
}

/** Imprime apenas os itens recém-lançados, evitando repetir toda a comanda a cada rodada do garçom. */
export function imprimirItensCozinha(
  db: SqliteDatabase,
  comandaId: number,
  itemIds: number[],
): Promise<ImprimirResultado> {
  const comanda = buscarComandaComItens(db, comandaId);
  const ids = new Set(itemIds);
  const somenteNovos = { ...comanda, itens: comanda.itens.filter((item) => ids.has(item.id)) };
  if (somenteNovos.itens.length === 0) throw new Error("Nenhum item novo para imprimir.");
  return imprimir(db, "cozinha", "cozinha", comandaId, montarViaCozinha(somenteNovos));
}

export function imprimirConta(db: SqliteDatabase, comandaId: number): Promise<ImprimirResultado> {
  const comanda = buscarComandaComItens(db, comandaId);
  return imprimir(db, "caixa", "conta", comandaId, montarViaCliente(comanda));
}

/**
 * Recibo pós-pagamento (seção 5.6/7.1). O Pix BRCode é montado aqui, não em
 * packages/db — que não pode depender de packages/printing — usando a chave
 * cadastrada em Configurações; sem chave cadastrada, o recibo sai sem QR.
 */
export function imprimirRecibo(
  db: SqliteDatabase,
  comandaId: number,
  fechamento: FechamentoComandaResultado,
): Promise<ImprimirResultado> {
  const comanda = buscarComandaComItens(db, comandaId);
  const configPix = buscarConfiguracaoPix(db);

  const pixBRCode =
    configPix.chave.trim().length > 0
      ? montarPixBRCode({
          chave: configPix.chave,
          nomeRecebedor: configPix.nomeRecebedor,
          cidade: configPix.cidade,
          valorCentavos: fechamento.totalDevidoCentavos,
        })
      : null;

  return imprimir(db, "caixa", "recibo", comandaId, montarReciboFechamento(comanda, { ...fechamento, pixBRCode }));
}

export function imprimirEntregador(
  db: SqliteDatabase,
  comandaId: number,
  dados: DadosEntrega,
): Promise<ImprimirResultado> {
  const comanda = buscarComandaComItens(db, comandaId);
  return imprimir(db, "entrega", "entregador", comandaId, montarViaEntregador(comanda, dados));
}

/** Relatório de fechamento de caixa (seção 5.6/7.1) — um job por sessão, não por comanda. */
export function imprimirRelatorioCaixa(db: SqliteDatabase, sessao: CaixaSessao): Promise<ImprimirResultado> {
  const resumo = calcularResumoVendasCaixa(db, sessao.id);
  const movimentos = listarMovimentosCaixa(db, sessao.id);
  return imprimir(db, "caixa", "relatorio_caixa", null, montarRelatorioCaixa(sessao, resumo, movimentos));
}

/** Fechamento do dia (seção 5.8) — diferente do fechamento de caixa: soma o dia calendário inteiro, não uma sessão. */
export function imprimirFechamentoDoDia(db: SqliteDatabase, dataIso: string): Promise<ImprimirResultado> {
  const fechamento = relatorioFechamentoDoDia(db, dataIso);
  return imprimir(db, "caixa", "fechamento_dia", null, montarFechamentoDoDia(dataIso, fechamento));
}

/**
 * IP gravado nos QR codes (fichas de mesa e tela de Diagnóstico) — fixado na
 * primeira vez que alguém precisa dele e reaproveitado depois. Sem isso,
 * reimprimir a ficha de uma mesa meses depois poderia gerar um QR diferente
 * só porque o roteador deu outro IP pro computador nesse meio tempo,
 * invalidando o adesivo já colado na mesa (seção "QR de mesa").
 */
export function obterOuFixarIpFicha(db: SqliteDatabase): string | null {
  const fixado = lerIpFicha(db);
  if (fixado) return fixado;
  const [detectado] = listarIpsLocais();
  if (detectado) fixarIpFicha(db, detectado, null);
  return detectado ?? null;
}

/**
 * Ficha de mesa com QR ("QR de mesa") — o QR carrega a URL completa (IP
 * fixado do caixa + porta do servidor + id da mesa), então o celular do
 * cliente não precisa de nenhuma configuração além de estar na mesma Wi-Fi.
 */
export function imprimirFichaMesa(db: SqliteDatabase, mesaId: number): Promise<ImprimirResultado> {
  const mesa = buscarMesaPorId(db, mesaId);
  if (!mesa) {
    throw new Error("Mesa não encontrada.");
  }

  const ip = obterOuFixarIpFicha(db);
  if (!ip) {
    throw new Error(
      "Não foi possível descobrir o IP da rede local. Confira se o computador está conectado à rede Wi-Fi/Ethernet.",
    );
  }

  const porta = lerConfiguracaoOuPadrao(db, "server.port", "8420");
  const url = `http://${ip}:${porta}/display/?tela=mesa&mesaId=${mesa.id}&numero=${mesa.numero}`;

  return imprimir(db, "caixa", "mesa_qr", null, montarFichaMesa(mesa, url));
}

export async function reimprimirJob(db: SqliteDatabase, jobId: number): Promise<void> {
  await enviarJob(db, jobId);
}

/**
 * Varredura periódica (seção 7.1): jobs que falharam e ainda não bateram o
 * teto de 3 tentativas voltam a ser tentados sem o operador precisar fazer
 * nada — só reimprime na mão se quiser forçar antes da próxima varredura.
 */
export function iniciarRetryPeriodicoDeImpressao(db: SqliteDatabase): void {
  if (retryTimer) return;
  retryTimer = setInterval(() => {
    for (const job of listarJobsParaRetry(db, MAX_TENTATIVAS)) {
      void enviarJob(db, job.id);
    }
  }, RETRY_INTERVALO_MS);
  retryTimer.unref();
}

export function pararRetryPeriodicoDeImpressao(): void {
  if (retryTimer) {
    clearInterval(retryTimer);
    retryTimer = null;
  }
}
