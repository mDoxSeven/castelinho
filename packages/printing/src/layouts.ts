import type {
  CaixaSessao,
  CanalVenda,
  ComandaComItens,
  ComandaItem,
  FechamentoComandaResultado,
  FechamentoDoDia,
  FormaPagamento,
  Mesa,
  MovimentoCaixa,
  ResumoVendasCaixa,
} from "@castelinho/shared";
import { formatCentavos } from "@castelinho/shared";
import { EscPosBuilder, linhaDuasColunas } from "./escpos";

const LARGURA_58MM = 32;

const NOME_FORMA_PAGAMENTO: Record<FormaPagamento, string> = {
  dinheiro: "Dinheiro",
  debito: "Débito",
  credito: "Crédito",
  pix: "Pix",
  vale_refeicao: "Vale-refeição",
  fiado: "Fiado",
};

const NOME_CANAL: Record<CanalVenda, string> = {
  salao: "Salão",
  retirada: "Retirada",
  delivery: "Delivery",
};

/** Sem fuso/Intl — mantém o cupom idêntico em qualquer máquina, independente de locale instalado. */
function formatarDataHora(iso: string): string {
  return iso.slice(0, 16).replace("T", " ");
}

function descreverItem(item: ComandaItem): string {
  if (item.tipo === "pizza") {
    return `Pizza ${item.tamanhoNome ?? ""} - ${item.sabores.map((s) => s.nome).join("/")}`;
  }
  return `${item.quantidade}x ${item.produtoNome ?? "Item"}`;
}

function itensAtivos(comanda: ComandaComItens): ComandaItem[] {
  return comanda.itens.filter((item) => item.canceladoEm == null);
}

function identificarComanda(comanda: ComandaComItens): string {
  return comanda.tipo === "mesa" ? `MESA ${comanda.mesaId ?? "?"}` : `COMANDA #${comanda.id}`;
}

/**
 * Via da cozinha (seção 7.1): grande, sem preços, observação em destaque —
 * quem está no forno precisa ler de longe e não errar o "sem cebola".
 */
export function montarViaCozinha(comanda: ComandaComItens, largura = LARGURA_58MM): Buffer {
  const builder = new EscPosBuilder()
    .alinhar("centro")
    .tamanhoDuplo(true)
    .negrito(true)
    .texto(identificarComanda(comanda))
    .tamanhoDuplo(false)
    .negrito(false)
    .alinhar("esquerda")
    .linhaSeparadora(largura);

  for (const item of itensAtivos(comanda)) {
    builder.negrito(true).texto(descreverItem(item).toUpperCase()).negrito(false);
    if (item.bordaNome) builder.texto(`Borda: ${item.bordaNome}`.toUpperCase());
    if (item.adicionais.length > 0) {
      builder.texto(`+ ${item.adicionais.map((a) => a.nome).join(", ")}`.toUpperCase());
    }
    if (item.observacoes.length > 0) {
      builder.negrito(true).texto(`>> ${item.observacoes.join(" · ")}`.toUpperCase()).negrito(false);
    }
    builder.linhaSeparadora(largura);
  }

  return builder.pular(3).cortar().build();
}

/** Via do cliente / conta (seção 7.1): itens, subtotal e total. Taxa de serviço e Pix entram na Fase 5 (caixa). */
export function montarViaCliente(comanda: ComandaComItens, largura = LARGURA_58MM): Buffer {
  const builder = new EscPosBuilder()
    .alinhar("centro")
    .negrito(true)
    .texto("PIZZARIA CASTELINHO")
    .negrito(false)
    .texto(comanda.tipo === "mesa" ? `Mesa ${comanda.mesaId ?? "?"}` : comanda.tipo.toUpperCase())
    .texto(`Comanda #${comanda.id}`)
    .alinhar("esquerda")
    .linhaSeparadora(largura);

  for (const item of itensAtivos(comanda)) {
    builder.texto(
      linhaDuasColunas(descreverItem(item), formatCentavos(item.precoUnitarioCentavos * item.quantidade), largura),
    );
    if (item.bordaNome) builder.texto(`  Borda: ${item.bordaNome}`);
  }

  builder.linhaSeparadora(largura);

  if (comanda.taxaEntregaCentavos != null && comanda.taxaEntregaCentavos > 0) {
    builder.texto(linhaDuasColunas("Taxa de entrega", formatCentavos(comanda.taxaEntregaCentavos), largura));
  }

  return builder
    .negrito(true)
    .texto(linhaDuasColunas("TOTAL", formatCentavos(comanda.totalCentavos), largura))
    .negrito(false)
    .pular(1)
    .alinhar("centro")
    .texto("Obrigado pela preferência!")
    .pular(3)
    .cortar()
    .build();
}

export interface DadosEntrega {
  enderecoOuObservacao: string;
  complemento?: string;
  referencia?: string;
  telefoneCliente?: string;
  valorAReceberCentavos: number;
  trocoParaCentavos?: number;
}

/** Via do entregador (seção 7.1): endereço, complemento, referência, telefone, valor a receber e troco para quanto. */
export function montarViaEntregador(
  comanda: ComandaComItens,
  dados: DadosEntrega,
  largura = LARGURA_58MM,
): Buffer {
  const builder = new EscPosBuilder()
    .alinhar("centro")
    .tamanhoDuplo(true)
    .negrito(true)
    .texto("ENTREGA")
    .tamanhoDuplo(false)
    .texto(`Comanda #${comanda.id}`)
    .negrito(false)
    .alinhar("esquerda")
    .linhaSeparadora(largura)
    .negrito(true)
    .texto("ENDEREÇO:")
    .negrito(false)
    .texto(dados.enderecoOuObservacao.trim() || "(não informado)");

  if (dados.complemento?.trim()) {
    builder.texto(dados.complemento.trim());
  }
  if (dados.referencia?.trim()) {
    builder.negrito(true).texto(`REF: ${dados.referencia.trim()}`).negrito(false);
  }
  if (dados.telefoneCliente?.trim()) {
    builder.texto(`Telefone: ${dados.telefoneCliente.trim()}`);
  }
  builder.linhaSeparadora(largura);

  for (const item of itensAtivos(comanda)) {
    builder.texto(descreverItem(item));
  }

  builder
    .linhaSeparadora(largura)
    .negrito(true)
    .texto(linhaDuasColunas("A RECEBER", formatCentavos(dados.valorAReceberCentavos), largura))
    .negrito(false);

  if (dados.trocoParaCentavos != null) {
    builder.texto(linhaDuasColunas("Troco para", formatCentavos(dados.trocoParaCentavos), largura));
  }

  return builder.pular(3).cortar().build();
}

/**
 * Recibo de fechamento (seção 5.6/7.1): subtotal, desconto e taxa de serviço
 * já aplicados, cada forma de pagamento com o troco quando houver, e o QR do
 * Pix — só quando `fechamento.pixBRCode` já vem preenchido, porque quem monta
 * o BRCode é o processo principal (packages/db não depende de
 * packages/printing), não esta função. Também pulsa a gaveta de dinheiro
 * quando alguma forma de pagamento foi em espécie (seção 6.6) — a gaveta fica
 * fisicamente ligada na mesma impressora do caixa, então o pulso viaja junto
 * no mesmo buffer, sem round-trip de rede extra.
 */
export function montarReciboFechamento(
  comanda: ComandaComItens,
  fechamento: FechamentoComandaResultado,
  largura = LARGURA_58MM,
): Buffer {
  const builder = new EscPosBuilder()
    .alinhar("centro")
    .negrito(true)
    .texto("PIZZARIA CASTELINHO")
    .negrito(false)
    .texto(comanda.tipo === "mesa" ? `Mesa ${comanda.mesaId ?? "?"}` : comanda.tipo.toUpperCase())
    .texto(`Comanda #${comanda.id}`)
    .alinhar("esquerda")
    .linhaSeparadora(largura);

  for (const item of itensAtivos(comanda)) {
    builder.texto(
      linhaDuasColunas(descreverItem(item), formatCentavos(item.precoUnitarioCentavos * item.quantidade), largura),
    );
  }

  builder
    .linhaSeparadora(largura)
    .texto(linhaDuasColunas("Subtotal", formatCentavos(fechamento.totalOriginalCentavos), largura));

  if (comanda.taxaEntregaCentavos != null && comanda.taxaEntregaCentavos > 0) {
    builder.texto(linhaDuasColunas("  Taxa de entrega", formatCentavos(comanda.taxaEntregaCentavos), largura));
  }
  if (fechamento.descontoCentavos > 0) {
    builder.texto(linhaDuasColunas("Desconto", `-${formatCentavos(fechamento.descontoCentavos)}`, largura));
  }
  if (fechamento.taxaServicoCentavos > 0) {
    builder.texto(linhaDuasColunas("Taxa de serviço", formatCentavos(fechamento.taxaServicoCentavos), largura));
  }

  builder
    .negrito(true)
    .texto(linhaDuasColunas("TOTAL", formatCentavos(fechamento.totalDevidoCentavos), largura))
    .negrito(false)
    .linhaSeparadora(largura)
    .texto("Pagamento:");

  for (const pagamento of fechamento.pagamentos) {
    builder.texto(
      linhaDuasColunas(NOME_FORMA_PAGAMENTO[pagamento.forma], formatCentavos(pagamento.valorCentavos), largura),
    );
    if (pagamento.trocoCentavos != null && pagamento.trocoCentavos > 0) {
      builder.texto(linhaDuasColunas("  Troco", formatCentavos(pagamento.trocoCentavos), largura));
    }
  }

  builder.pular(1).alinhar("centro").texto("Obrigado pela preferência!");

  if (fechamento.pixBRCode) {
    builder.pular(1).texto("Pague com Pix:").pular(1).qrCode(fechamento.pixBRCode).pular(1);
  }

  if (fechamento.pagamentos.some((pagamento) => pagamento.forma === "dinheiro")) {
    builder.abrirGaveta();
  }

  return builder.pular(2).cortar().build();
}

/**
 * Relatório impresso no fechamento do caixa (seção 5.6/7.1): total vendido
 * por forma de pagamento, sangrias/suprimentos e a conferência cega (contado
 * vs. esperado). Impresso uma vez por sessão, não por comanda.
 */
export function montarRelatorioCaixa(
  sessao: CaixaSessao,
  resumo: ResumoVendasCaixa,
  movimentos: MovimentoCaixa[],
  largura = LARGURA_58MM,
): Buffer {
  const builder = new EscPosBuilder()
    .alinhar("centro")
    .negrito(true)
    .texto("PIZZARIA CASTELINHO")
    .texto("FECHAMENTO DE CAIXA")
    .negrito(false)
    .alinhar("esquerda")
    .linhaSeparadora(largura)
    .texto(linhaDuasColunas("Aberto em", formatarDataHora(sessao.abertaEm), largura));

  if (sessao.fechadaEm) {
    builder.texto(linhaDuasColunas("Fechado em", formatarDataHora(sessao.fechadaEm), largura));
  }

  builder
    .linhaSeparadora(largura)
    .negrito(true)
    .texto(linhaDuasColunas("TOTAL VENDIDO", formatCentavos(resumo.totalVendidoCentavos), largura))
    .negrito(false)
    .texto(`${resumo.numeroComandas} comanda(s) fechada(s)`)
    .linhaSeparadora(largura);

  if (resumo.totalPorForma.length === 0) {
    builder.texto("Nenhuma venda nesta sessão.");
  } else {
    for (const linha of resumo.totalPorForma) {
      builder.texto(linhaDuasColunas(NOME_FORMA_PAGAMENTO[linha.forma], formatCentavos(linha.totalCentavos), largura));
    }
  }

  const sangrias = movimentos.filter((m) => m.tipo === "sangria");
  const suprimentos = movimentos.filter((m) => m.tipo === "suprimento");

  if (movimentos.length > 0) {
    builder.linhaSeparadora(largura).texto("Sangrias e suprimentos:");
    for (const movimento of movimentos) {
      const sinal = movimento.tipo === "sangria" ? "-" : "+";
      builder.texto(linhaDuasColunas(`  ${movimento.motivo}`, `${sinal}${formatCentavos(movimento.valorCentavos)}`, largura));
    }
  }

  const totalSangrias = sangrias.reduce((acc, m) => acc + m.valorCentavos, 0);
  const totalSuprimentos = suprimentos.reduce((acc, m) => acc + m.valorCentavos, 0);

  builder
    .linhaSeparadora(largura)
    .texto(linhaDuasColunas("Fundo de abertura", formatCentavos(sessao.valorAberturaCentavos), largura))
    .texto(linhaDuasColunas("Suprimentos", formatCentavos(totalSuprimentos), largura))
    .texto(linhaDuasColunas("Sangrias", `-${formatCentavos(totalSangrias)}`, largura));

  if (sessao.valorFechamentoEsperadoCentavos != null) {
    builder.texto(linhaDuasColunas("Esperado em dinheiro", formatCentavos(sessao.valorFechamentoEsperadoCentavos), largura));
  }
  if (sessao.valorFechamentoInformadoCentavos != null) {
    builder.texto(linhaDuasColunas("Contado na gaveta", formatCentavos(sessao.valorFechamentoInformadoCentavos), largura));
  }
  if (sessao.diferencaCentavos != null) {
    builder
      .negrito(true)
      .texto(
        linhaDuasColunas(
          sessao.diferencaCentavos === 0 ? "Bateu certinho" : sessao.diferencaCentavos > 0 ? "Sobrando" : "Faltando",
          formatCentavos(Math.abs(sessao.diferencaCentavos)),
          largura,
        ),
      )
      .negrito(false);
  }

  return builder.pular(3).cortar().build();
}

/**
 * Fechamento do dia (seção 5.8): diferente do fechamento de caixa (por
 * sessão), soma os pagamentos do dia calendário inteiro — por forma de
 * pagamento e por canal (salão/retirada/delivery).
 */
export function montarFechamentoDoDia(dataIso: string, fechamento: FechamentoDoDia, largura = LARGURA_58MM): Buffer {
  const builder = new EscPosBuilder()
    .alinhar("centro")
    .negrito(true)
    .texto("PIZZARIA CASTELINHO")
    .texto("FECHAMENTO DO DIA")
    .negrito(false)
    .texto(dataIso.split("-").reverse().join("/"))
    .alinhar("esquerda")
    .linhaSeparadora(largura)
    .negrito(true)
    .texto(linhaDuasColunas("TOTAL VENDIDO", formatCentavos(fechamento.totalVendidoCentavos), largura))
    .negrito(false)
    .texto(`${fechamento.numeroComandas} comanda(s)`)
    .texto(linhaDuasColunas("Ticket médio", formatCentavos(fechamento.ticketMedioCentavos), largura))
    .linhaSeparadora(largura);

  if (fechamento.totalPorForma.length === 0) {
    builder.texto("Nenhuma venda nesse dia.");
  } else {
    builder.texto("Por forma de pagamento:");
    for (const linha of fechamento.totalPorForma) {
      builder.texto(
        linhaDuasColunas(
          `  ${NOME_FORMA_PAGAMENTO[linha.forma as FormaPagamento] ?? linha.forma}`,
          formatCentavos(linha.totalCentavos),
          largura,
        ),
      );
    }
  }

  if (fechamento.totalPorCanal.length > 0) {
    builder.linhaSeparadora(largura).texto("Por canal:");
    for (const linha of fechamento.totalPorCanal) {
      builder.texto(
        linhaDuasColunas(`  ${NOME_CANAL[linha.canal]} (${linha.numeroComandas})`, formatCentavos(linha.totalCentavos), largura),
      );
    }
  }

  return builder.pular(3).cortar().build();
}

/**
 * Ficha de mesa com QR ("QR de mesa"): o cliente aponta a câmera, cai direto
 * no cardápio pelo navegador do próprio celular, sem instalar nada — o QR
 * carrega a URL completa (host:porta do caixa na rede local + id da mesa),
 * então a impressora nem precisa saber nada sobre rede além de imprimir bytes.
 */
export function montarFichaMesa(mesa: Mesa, url: string, largura = LARGURA_58MM): Buffer {
  return new EscPosBuilder()
    .alinhar("centro")
    .negrito(true)
    .tamanhoDuplo(true)
    .texto("PIZZARIA CASTELINHO")
    .tamanhoDuplo(false)
    .negrito(false)
    .linhaSeparadora(largura)
    .negrito(true)
    .texto(`MESA ${mesa.numero}`)
    .negrito(false)
    .pular(1)
    .texto("Aponte a câmera do celular")
    .texto("pro código abaixo:")
    .pular(1)
    .qrCode(url)
    .pular(1)
    .texto("Veja o cardápio e chame")
    .texto("o garçom quando quiser!")
    .pular(3)
    .cortar()
    .build();
}
