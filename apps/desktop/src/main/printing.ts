import {
  buscarClientePorId,
  buscarComandaComItens,
  buscarConfiguracaoPix,
  buscarImpressoraPorDestino,
  buscarJobParaEnviar,
  buscarMesaPorId,
  calcularResumoVendasCaixa,
  enfileirarImpressao,
  fixarIpFicha,
  fecharComanda,
  lerConfiguracaoOuPadrao,
  lerIpFicha,
  listarJobsParaRetry,
  listarMovimentosCaixa,
  listarPagamentosPorComanda,
  listarEnderecosDoCliente,
  marcarEnviando,
  marcarFalhou,
  marcarImpresso,
  relatorioDiario,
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
  type DadosClienteImpressao,
} from "@castelinho/printing";
import type {
  CaixaSessao,
  ComandaComItens,
  DestinoImpressora,
  FechamentoComandaResultado,
  FecharComandaInput,
  ImprimirResultado,
  TipoImpressao,
} from "@castelinho/shared";
import { assinarMesa } from "./mesaQr";
import { enviarParaImpressoraWindows } from "./impressoraWindows";
import { EscPosBuilder } from "@castelinho/printing";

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
  } else if (job.impressoraTipoConexao !== "windows" && (job.impressoraHost == null || job.impressoraPorta == null)) {
    marcarFalhou(db, jobId, "Impressora sem host/porta configurados.");
    return false;
  }

  marcarEnviando(db, jobId);
  const resultado =
    job.impressoraTipoConexao === "windows"
      ? await enviarParaImpressoraWindows(job.impressoraNomeWindows ?? "", job.conteudo, job.impressoraPapelMm)
      : job.impressoraTipoConexao === "serial"
      ? await enviarParaImpressoraSerial(job.impressoraCaminhoSerial!, job.conteudo, 5000, job.impressoraBaudRate)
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
  const impressora = buscarImpressoraPorDestino(db, destino) ?? (destino === "cozinha" ? buscarImpressoraPorDestino(db, "caixa") : null);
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
    mensagem: impressora.tipoConexao === "windows"
      ? "O Windows não confirmou o envio. Confira a fila de impressão do Windows antes de solicitar outra via."
      : `A impressora "${impressora.nome}" não respondeu agora. O pedido ficou na fila e será reimpresso automaticamente.`,
  };
}

export function imprimirTeste(db: SqliteDatabase, destino: DestinoImpressora): Promise<ImprimirResultado> {
  const cupom = new EscPosBuilder().alinhar("centro").negrito(true).texto("CASTELINHO PDV").negrito(false)
    .texto("TESTE DE IMPRESSAO").texto(new Date().toLocaleString("pt-BR")).linhaSeparadora()
    .texto("Acentos: pão, café, açúcar, ação").texto("Se esta via saiu legivel,").texto("a conexao esta funcionando.")
    .pular(3).cortar().build();
  return imprimir(db,destino,"conta",null,cupom);
}

function dadosPagamentoCozinha(db: SqliteDatabase, comanda: ComandaComItens): DadosClienteImpressao {
  const pix = buscarConfiguracaoPix(db);
  const pagamentos = listarPagamentosPorComanda(db, comanda.id);
  const valorPix = pagamentos.length
    ? pagamentos.filter(p => p.forma === "pix").reduce((soma,p) => soma + p.valorCentavos,0)
    : comanda.pagamentoPrevisto === "pix" ? comanda.totalCentavos : 0;
  const formaPagamento = pagamentos.length === 1 ? pagamentos[0]!.forma : comanda.pagamentoPrevisto ?? undefined;
  return {
    ...dadosClienteDelivery(db, comanda),
    ...comanda.dadosEntregaNota,
    totalPedidoCentavos: comanda.totalCentavos,
    valorAReceberCentavos: comanda.status === "fechada" || formaPagamento === "online" ? 0 : comanda.totalCentavos + (formaPagamento === "credito" ? Math.round(comanda.totalCentavos * 0.05) : 0),
    formaPagamento,
    pagamentos,
    pixBRCode: valorPix > 0 && pix.chave.trim()
      ? montarPixBRCode({chave: pix.chave, nomeRecebedor: pix.nomeRecebedor, cidade: pix.cidade, valorCentavos: valorPix}) : null,
  };
}

export function confirmarDadosEntrega(db: SqliteDatabase, comandaId: number, dados?: import("@castelinho/shared").DadosEntregaInput): ComandaComItens {
  let comanda = buscarComandaComItens(db, comandaId);
  if (comanda.tipo === "retirada" && dados) {
    db.prepare("UPDATE comandas SET nota_entrega_json=? WHERE id=? AND deleted_at IS NULL")
      .run(JSON.stringify({enderecoOuObservacao: "", valorAReceberCentavos: comanda.totalCentavos,
        telefoneCliente: dados.telefoneCliente?.trim() || ""}), comandaId);
    return buscarComandaComItens(db, comandaId);
  }
  if (comanda.tipo === "delivery" && dados) {
    const taxa = dados.taxaEntregaCentavos ?? comanda.taxaEntregaCentavos ?? 0;
    if (!Number.isSafeInteger(taxa) || taxa < 0) throw new Error("Informe uma taxa de entrega valida.");
    if (comanda.status === "fechada" && taxa !== (comanda.taxaEntregaCentavos ?? 0))
      throw new Error("A taxa de um pedido pago nao pode ser alterada.");
    comanda = {...comanda, taxaEntregaCentavos: taxa,
      totalCentavos: comanda.totalCentavos - (comanda.taxaEntregaCentavos ?? 0) + taxa};
    if (!dados.enderecoOuObservacao?.trim()) throw new Error("Informe o endereco de entrega.");
    if (!dados.formaPagamento || !["dinheiro","debito","credito","pix","online","fiado"].includes(dados.formaPagamento)) throw new Error("Confirme a forma de pagamento.");
    if (dados.formaPagamento === "dinheiro" && dados.trocoParaCentavos != null &&
        (!Number.isSafeInteger(dados.trocoParaCentavos) || dados.trocoParaCentavos < comanda.totalCentavos))
      throw new Error("O valor recebido deve cobrir o total do pedido.");
    if (dados.formaPagamento === "pix" && comanda.status !== "fechada" && !buscarConfiguracaoPix(db).chave.trim())
      throw new Error("Cadastre a chave Pix nas configuracoes antes de imprimir.");
    const nota = {...dados, valorAReceberCentavos: comanda.totalCentavos,
      trocoParaCentavos: dados.formaPagamento === "dinheiro" ? dados.trocoParaCentavos : undefined};
    db.transaction(() => {
      db.prepare("UPDATE comandas SET nota_entrega_json=?, taxa_entrega_centavos=?, pagamento_previsto=CASE WHEN status='aberta' THEN ? ELSE pagamento_previsto END WHERE id=? AND deleted_at IS NULL")
        .run(JSON.stringify(nota), taxa, dados.formaPagamento, comandaId);
    })();
    comanda = buscarComandaComItens(db, comandaId);
  }
  return comanda;
}

export function imprimirCozinha(db: SqliteDatabase, comandaId: number, dados?: import("@castelinho/shared").DadosEntregaInput): Promise<ImprimirResultado> {
  const comanda = confirmarDadosEntrega(db, comandaId, dados);
  return imprimir(db, "cozinha", "cozinha", comandaId, montarViaCozinha(comanda, undefined, dadosPagamentoCozinha(db, comanda)));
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
  return imprimir(db, "cozinha", "cozinha", comandaId, montarViaCozinha(somenteNovos, undefined, dadosPagamentoCozinha(db, comanda)));
}

export function imprimirConta(db: SqliteDatabase, comandaId: number): Promise<ImprimirResultado> {
  const comanda = buscarComandaComItens(db, comandaId);
  return imprimir(db, "caixa", "conta", comandaId, montarViaCliente(comanda, undefined, dadosClienteDelivery(db, comanda)));
}

/** Usa o endereço escolhido neste pedido, nunca outro endereço do cadastro. */
function dadosClienteDelivery(db: SqliteDatabase, comanda: ComandaComItens): DadosClienteImpressao | undefined {
  if (comanda.tipo !== "delivery" && comanda.tipo !== "retirada") return undefined;
  const cliente = comanda.clienteId == null ? null : buscarClientePorId(db, comanda.clienteId);
  const endereco = comanda.clienteId == null ? undefined : listarEnderecosDoCliente(db, comanda.clienteId).find((item) => item.id === comanda.enderecoId);
  return {
    nomeCliente: cliente?.nome,
    telefoneCliente: cliente?.telefone,
    enderecoOuObservacao: endereco?.endereco,
    bairro: endereco?.bairroNome ?? undefined,
    complemento: endereco?.complemento ?? undefined,
    referencia: endereco?.referencia ?? undefined,
    ...comanda.dadosEntregaNota,
  };
}

/**
 * Recibo pós-pagamento (seção 5.6/7.1). O Pix BRCode é montado aqui, não em
 * packages/db — que não pode depender de packages/printing — usando a chave
 * cadastrada em Configurações; sem chave cadastrada, o recibo sai sem QR.
 */
export async function receberPagamento(db: SqliteDatabase, input: FecharComandaInput, usuarioId: number, aoFechar: (comandaId: number) => void = () => undefined): Promise<FechamentoComandaResultado> {
  const resultado = fecharComanda(db, input, usuarioId);
  aoFechar(resultado.comanda.id);
  if (input.imprimirComprovante === true) {
    try { resultado.impressao = await imprimirRecibo(db, resultado.comanda.id, resultado); }
    catch (erro) { resultado.impressao = { impresso: false, mensagem: erro instanceof Error ? erro.message : "Falha ao imprimir comprovante." }; }
  }
  return resultado;
}

export function imprimirRecibo(
  db: SqliteDatabase,
  comandaId: number,
  fechamento: FechamentoComandaResultado,
): Promise<ImprimirResultado> {
  const comanda = buscarComandaComItens(db, comandaId);
  const configPix = buscarConfiguracaoPix(db);
  const valorPix = fechamento.pagamentos.filter((pagamento) => pagamento.forma === "pix").reduce((soma, pagamento) => soma + pagamento.valorCentavos, 0);
  const pixBRCode =
    valorPix > 0 && configPix.chave.trim().length > 0
      ? montarPixBRCode({
          chave: configPix.chave,
          nomeRecebedor: configPix.nomeRecebedor,
          cidade: configPix.cidade,
          valorCentavos: valorPix,
        })
      : null;

  return imprimir(db, "caixa", "recibo", comandaId, montarReciboFechamento(comanda, { ...fechamento, pixBRCode }, undefined, {
    ...dadosClienteDelivery(db, comanda),
    nomeRecebedorPix: configPix.nomeRecebedor,
  }));
}

export function imprimirEntregador(
  db: SqliteDatabase,
  comandaId: number,
  dados: DadosEntrega,
): Promise<ImprimirResultado> {
  const comanda = dados.taxaEntregaCentavos != null ? confirmarDadosEntrega(db, comandaId, dados) : buscarComandaComItens(db, comandaId);
  const configPix = buscarConfiguracaoPix(db);
  // Uma comanda já fechada não deve gerar outra cobrança na entrega.
  const totalBase = dados.taxaEntregaCentavos != null ? comanda.totalCentavos : dados.valorAReceberCentavos;
  const valorAReceberCentavos = comanda.status === "fechada" || dados.formaPagamento === "online" ? 0 : totalBase + (dados.formaPagamento === "credito" ? Math.round(totalBase * 0.05) : 0);
  const pixBRCode = dados.formaPagamento === "pix" && configPix.chave.trim() && valorAReceberCentavos > 0
    ? montarPixBRCode({ chave: configPix.chave, nomeRecebedor: configPix.nomeRecebedor, cidade: configPix.cidade, valorCentavos: valorAReceberCentavos })
    : null;
  return imprimir(db, "entrega", "entregador", comandaId, montarViaEntregador(comanda, {
    ...dadosClienteDelivery(db, comanda),
    ...dados,
    totalPedidoCentavos: comanda.totalCentavos + (dados.formaPagamento === "credito" ? Math.round(comanda.totalCentavos * 0.05) : 0),
    valorAReceberCentavos,
    trocoParaCentavos: valorAReceberCentavos > 0 ? dados.trocoParaCentavos : undefined,
    pixBRCode,
    nomeRecebedorPix: configPix.nomeRecebedor,
  }));
}

/** Relatório de fechamento de caixa (seção 5.6/7.1) — um job por sessão, não por comanda. */
export function imprimirRelatorioCaixa(db: SqliteDatabase, sessao: CaixaSessao): Promise<ImprimirResultado> {
  const resumo = calcularResumoVendasCaixa(db, sessao.id);
  const movimentos = listarMovimentosCaixa(db, sessao.id);
  return imprimir(db, "caixa", "relatorio_caixa", null, montarRelatorioCaixa(sessao, resumo, movimentos));
}

/** Fechamento do dia (seção 5.8) — diferente do fechamento de caixa: soma o dia calendário inteiro, não uma sessão. */
export function imprimirFechamentoDoDia(db: SqliteDatabase, dataIso: string): Promise<ImprimirResultado> {
  const diario = relatorioDiario(db, dataIso);
  return imprimir(db, "caixa", "fechamento_dia", null, montarFechamentoDoDia(dataIso, diario.vendas, undefined, diario));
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
export function urlFichaMesa(db: SqliteDatabase, mesaId: number): string {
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
  return `http://${ip}:${porta}/display/?tela=mesa&mesaId=${mesa.id}&numero=${mesa.numero}&assinatura=${assinarMesa(db, mesa.id)}`;
}

export function imprimirFichaMesa(db: SqliteDatabase, mesaId: number): Promise<ImprimirResultado> {
  const mesa = buscarMesaPorId(db, mesaId);
  if (!mesa) throw new Error("Mesa não encontrada.");
  return imprimir(db, "caixa", "mesa_qr", null, montarFichaMesa(mesa, urlFichaMesa(db, mesaId)));
}

export async function reimprimirJob(db: SqliteDatabase, jobId: number): Promise<void> {
  if (!buscarJobParaEnviar(db, jobId)) throw new Error("Impressão indisponível: o pedido pode ter sido excluído.");
  if (!await enviarJob(db, jobId)) throw new Error("A impressora não confirmou o envio. Confira a fila de impressão.");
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
