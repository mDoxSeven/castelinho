import type {
  CaixaSessao,
  CanalVenda,
  ComandaComItens,
  ComandaItem,
  FechamentoComandaResultado,
  FechamentoDoDia,
  RelatorioDiario,
  FormaPagamento,
  Mesa,
  MovimentoCaixa,
  ResumoVendasCaixa,
} from "@castelinho/shared";
import { formatCentavos } from "@castelinho/shared";
import { EscPosBuilder, linhaDuasColunas } from "./escpos";
import { LOGO_CUPOM } from "./logoCupom";

const LARGURA_58MM = 32;

const NOME_FORMA_PAGAMENTO: Record<FormaPagamento, string> = {
  dinheiro: "Dinheiro",
  debito: "Débito",
  credito: "Crédito",
  pix: "Pix",
  online: "Pagamento online",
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

/** Cada sabor ocupa sua própria linha; nomes nunca disputam espaço com o preço. */
function imprimirItem(builder: EscPosBuilder, item: ComandaItem, largura: number): void {
  if (item.tipo === "pizza") {
    builder.alinhar("centro").tamanhoDuplo(true)
      .texto(item.tamanhoNome ?? "Pizza").tamanhoDuplo(false).alinhar("esquerda");
    if (item.quantidade > 1) builder.texto(item.quantidade + "x Pizza");
    for (const sabor of item.sabores) {
      builder.texto((sabor.fracao === 0.5 ? "1/2 " : "") + sabor.nome);
    }
  } else {
    builder.texto(item.quantidade + "x " + (item.produtoNome ?? "Item"));
    if (item.bebidaPromocional) builder.negrito(true).texto(item.bebidaPromocional === "guarana" ? "BRINDE - GRATIS" : "BEBIDA PROMOCIONAL").negrito(false);
    if (item.tamanhoNome) builder.texto("Tamanho: " + item.tamanhoNome);
  }
  if (item.bordaNome) builder.negrito(true).texto(`Borda: ${item.bordaNome}`).negrito(false);
  for (const adicional of item.adicionais) builder.texto(`+ ${adicional.quantidade > 1 ? `${adicional.quantidade}x ` : ""}${adicional.nome}`);
  for (const observacao of item.observacoes) builder.negrito(true).texto(`>> ${observacao}`).negrito(false);
  builder.texto(linhaDuasColunas("Valor", formatCentavos(item.precoUnitarioCentavos * item.quantidade), largura));
}

function itensAtivos(comanda: ComandaComItens): ComandaItem[] {
  return comanda.itens.filter((item) => item.canceladoEm == null);
}

function imprimirResumoBebidasPromocionais(builder: EscPosBuilder, comanda: ComandaComItens): void {
  const itens = itensAtivos(comanda);
  const gratis = itens.filter((item) => item.bebidaPromocional === "guarana").reduce((soma, item) => soma + item.quantidade, 0);
  const trocas = itens.filter((item) => item.bebidaPromocional === "coca").reduce((soma, item) => soma + item.quantidade, 0);
  if (gratis || trocas) {
    builder.negrito(true);
    if (gratis) builder.texto(`TOTAL DE REFRIS GRATIS: ${gratis}`);
    if (trocas) builder.texto(`TOTAL DE REFRIS PROMO: ${trocas}`);
    builder.negrito(false);
  }
}

function identificarComanda(comanda: ComandaComItens): string {
  return comanda.tipo === "mesa" ? `MESA ${comanda.mesaId ?? "?"}` : `COMANDA #${comanda.id}`;
}

export interface DadosClienteImpressao {
  totalPedidoCentavos?: number;
  valorAReceberCentavos?: number;
  trocoParaCentavos?: number;
  pagamentos?: Array<{forma: FormaPagamento; valorCentavos: number}>;
  formaPagamento?: FormaPagamento;
  pixBRCode?: string | null;
  nomeCliente?: string;
  telefoneCliente?: string;
  bairro?: string;
  enderecoOuObservacao?: string;
  complemento?: string;
  referencia?: string;
  nomeRecebedorPix?: string;
}

function cabecalhoCliente(comanda: ComandaComItens, dados?: DadosClienteImpressao): EscPosBuilder {
  const builder = new EscPosBuilder()
    .alinhar("centro")
    .imagemRaster(LOGO_CUPOM.larguraEmBytes, LOGO_CUPOM.altura, LOGO_CUPOM.pontos)
    .pular(1)
    .negrito(true)
    .texto("PIZZARIA CASTELINHO")
    .negrito(false)
    .texto(comanda.tipo === "mesa" ? `Mesa ${comanda.mesaId ?? "?"}` : comanda.tipo.toUpperCase())
    .texto(`Comanda #${comanda.id}`)
    .alinhar("esquerda");

  if (comanda.tipo === "delivery" || comanda.tipo === "retirada") {
    if (dados?.nomeCliente?.trim()) builder.texto(`Cliente: ${dados.nomeCliente.trim()}`);
    if (dados?.telefoneCliente?.trim()) builder.texto(`Telefone: ${dados.telefoneCliente.trim()}`);
  }
  if (comanda.tipo === "delivery") {
    builder.negrito(true).texto("ENDEREÇO DE ENTREGA:").negrito(false)
      .texto(dados?.enderecoOuObservacao?.trim() || "(não informado)");
    if (dados?.bairro?.trim()) builder.texto(`Bairro: ${dados.bairro.trim()}`);
    if (dados?.complemento?.trim()) builder.texto(`Complemento: ${dados.complemento.trim()}`);
    if (dados?.referencia?.trim()) builder.texto(`REF: ${dados.referencia.trim()}`);
  }
  return builder;
}

/**
 * Via da cozinha: pedido completo com valores e sabores em linhas separadas.
 */
export function montarViaCozinha(comanda: ComandaComItens, largura = LARGURA_58MM, dados?: DadosClienteImpressao): Buffer {
  const builder = cabecalhoCliente(comanda, dados)
    .alinhar("centro")
    .texto("VIA DA COZINHA")
    .tamanhoDuplo(true)
    .negrito(true)
    .texto(identificarComanda(comanda))
    .tamanhoDuplo(false)
    .negrito(false)
    .alinhar("esquerda")
    .linhaSeparadora(largura);

  for (const item of itensAtivos(comanda)) {
    imprimirItem(builder, item, largura);
    builder.linhaSeparadora(largura);
  }

  const totalItens = itensAtivos(comanda).reduce((soma, item) => soma + item.precoUnitarioCentavos * item.quantidade, 0);
  imprimirResumoBebidasPromocionais(builder, comanda);
  if (comanda.tipo === "delivery" || comanda.taxaEntregaCentavos) {
    builder.texto(linhaDuasColunas("Subtotal dos itens", formatCentavos(totalItens), largura));
    builder.texto(linhaDuasColunas("Taxa de entrega", formatCentavos(comanda.taxaEntregaCentavos ?? 0), largura));
  }
  builder.negrito(true).texto(linhaDuasColunas("TOTAL DESTA VIA", formatCentavos(totalItens + (comanda.taxaEntregaCentavos ?? 0)), largura)).negrito(false);
  if (dados?.pagamentos?.length) {
    builder.texto("Pagamento recebido:");
    for (const pagamento of dados.pagamentos) builder.texto(linhaDuasColunas(NOME_FORMA_PAGAMENTO[pagamento.forma], formatCentavos(pagamento.valorCentavos), largura));
  } else if (dados?.formaPagamento) {
    builder.texto("Pagamento: " + NOME_FORMA_PAGAMENTO[dados.formaPagamento]);
    if (dados.formaPagamento === "credito" && comanda.tipo !== "delivery") builder.texto(linhaDuasColunas("Credito +5% / a cobrar", formatCentavos(Math.round(comanda.totalCentavos * 1.05)), largura));
    if (dados.formaPagamento === "online") builder.texto("PAGO ONLINE PELO APP");
  } else builder.texto("Pagamento: a definir");
  if (comanda.tipo === "delivery" && dados?.valorAReceberCentavos != null) {
    const totalPedido = dados.totalPedidoCentavos ?? comanda.totalCentavos;
    if (dados.formaPagamento === "credito" && dados.valorAReceberCentavos > 0)
      builder.texto(linhaDuasColunas("Acrescimo credito (5%)", formatCentavos(Math.round(totalPedido * 0.05)), largura));
    builder.texto(linhaDuasColunas("TOTAL DO PEDIDO", formatCentavos(dados.formaPagamento === "credito" && dados.valorAReceberCentavos > 0 ? totalPedido + Math.round(totalPedido * 0.05) : totalPedido), largura));
    builder.texto(linhaDuasColunas("A RECEBER NA ENTREGA", formatCentavos(dados.valorAReceberCentavos), largura));
    if (dados.formaPagamento === "dinheiro" && dados.valorAReceberCentavos > 0) {
      if (dados.trocoParaCentavos != null && dados.trocoParaCentavos > dados.valorAReceberCentavos) {
        builder.texto(linhaDuasColunas("Cliente paga com", formatCentavos(dados.trocoParaCentavos), largura));
        builder.texto(linhaDuasColunas("LEVAR TROCO", formatCentavos(dados.trocoParaCentavos - dados.valorAReceberCentavos), largura));
      } else builder.texto("DINHEIRO SEM TROCO");
    }
    if (comanda.status === "fechada") builder.texto("PEDIDO PAGO");
  }
  if (dados?.pixBRCode) {
    builder.alinhar("centro").texto("Pix").qrCode(dados.pixBRCode).alinhar("esquerda");
  }
  return builder.pular(3).cortar().build();
}

/** Via do cliente / conta (seção 7.1): itens, subtotal e total. Taxa de serviço e Pix entram na Fase 5 (caixa). */
export function montarViaCliente(comanda: ComandaComItens, largura = LARGURA_58MM, dados?: DadosClienteImpressao): Buffer {
  const builder = cabecalhoCliente(comanda, dados).linhaSeparadora(largura);

  for (const item of itensAtivos(comanda)) {
    imprimirItem(builder, item, largura);
    builder.pular(1);
  }

  imprimirResumoBebidasPromocionais(builder, comanda);
  builder.linhaSeparadora(largura);

  if (comanda.tipo === "delivery" || (comanda.taxaEntregaCentavos != null && comanda.taxaEntregaCentavos > 0)) {
    builder.texto(linhaDuasColunas("Subtotal dos itens", formatCentavos(comanda.totalCentavos - (comanda.taxaEntregaCentavos ?? 0)), largura));
    builder.texto(linhaDuasColunas("Taxa de entrega", formatCentavos(comanda.taxaEntregaCentavos ?? 0), largura));
  }

  const acrescimoCredito = comanda.status === "aberta" && comanda.pagamentoPrevisto === "credito"
    ? Math.round(comanda.totalCentavos * 0.05) : 0;
  if (acrescimoCredito > 0) builder.texto(linhaDuasColunas("Credito +5%", formatCentavos(acrescimoCredito), largura));
  return builder
    .negrito(true)
    .texto(linhaDuasColunas("TOTAL", formatCentavos(comanda.totalCentavos + acrescimoCredito), largura))
    .negrito(false)
    .pular(1)
    .alinhar("centro")
    .texto("Obrigado pela preferência!")
    .pular(3)
    .cortar()
    .build();
}

export interface DadosEntrega extends DadosClienteImpressao {
  taxaEntregaCentavos?: number;
  enderecoOuObservacao: string;
  complemento?: string;
  referencia?: string;
  telefoneCliente?: string;
  valorAReceberCentavos: number;
  trocoParaCentavos?: number;
  formaPagamento?: FormaPagamento;
  pixBRCode?: string | null;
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
    .linhaSeparadora(largura);

  if (dados.nomeCliente?.trim()) builder.texto(`Cliente: ${dados.nomeCliente.trim()}`);
  builder.negrito(true)
    .texto("ENDEREÇO:")
    .texto(dados.enderecoOuObservacao.trim() || "(não informado)").negrito(false);

  if (dados.bairro?.trim()) builder.texto(`Bairro: ${dados.bairro.trim()}`);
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
    imprimirItem(builder, item, largura);
  }

  imprimirResumoBebidasPromocionais(builder, comanda);
  builder.texto(linhaDuasColunas("Taxa de entrega", formatCentavos(comanda.taxaEntregaCentavos ?? 0), largura));
  builder.texto(linhaDuasColunas("TOTAL DO PEDIDO", formatCentavos(dados.totalPedidoCentavos ?? comanda.totalCentavos), largura));
  builder
    .linhaSeparadora(largura)
    .negrito(true)
    .texto("A RECEBER")
    .texto(formatCentavos(dados.valorAReceberCentavos))
    .negrito(false);

  if (dados.formaPagamento === "online") builder.negrito(true).texto("PAGO ONLINE PELO APP").negrito(false);

  if (dados.trocoParaCentavos != null) {
    builder.texto(linhaDuasColunas("Troco para", formatCentavos(dados.trocoParaCentavos), largura));
  }

  if (dados.pixBRCode && dados.formaPagamento === "pix") {
    builder.pular(1).alinhar("centro").texto("Pague com Pix:");
    if (dados.nomeRecebedorPix?.trim()) builder.texto(`Recebedor: ${dados.nomeRecebedorPix.trim()}`);
    builder.qrCode(dados.pixBRCode).alinhar("esquerda");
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
  dados?: DadosClienteImpressao,
): Buffer {
  const builder = cabecalhoCliente(comanda, dados).linhaSeparadora(largura);

  for (const item of itensAtivos(comanda)) {
    imprimirItem(builder, item, largura);
    builder.pular(1);
  }

  imprimirResumoBebidasPromocionais(builder, comanda);
  builder
    .linhaSeparadora(largura)
    .texto(linhaDuasColunas("Subtotal", formatCentavos(fechamento.totalOriginalCentavos - (comanda.taxaEntregaCentavos ?? 0)), largura));

  if (comanda.tipo === "delivery" || (comanda.taxaEntregaCentavos != null && comanda.taxaEntregaCentavos > 0)) {
    builder.texto(linhaDuasColunas("  Taxa de entrega", formatCentavos(comanda.taxaEntregaCentavos ?? 0), largura));
  }
  if (fechamento.descontoCentavos > 0) {
    builder.texto(linhaDuasColunas("Desconto", `-${formatCentavos(fechamento.descontoCentavos)}`, largura));
  }
  if (fechamento.taxaServicoCentavos > 0) {
    builder.texto(linhaDuasColunas("Taxa de serviço", formatCentavos(fechamento.taxaServicoCentavos), largura));
  }

  if (fechamento.acrescimoCreditoCentavos) builder.texto(linhaDuasColunas("Credito +5%", formatCentavos(fechamento.acrescimoCreditoCentavos), largura));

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

  if (fechamento.pixBRCode && fechamento.pagamentos.some((pagamento) => pagamento.forma === "pix" && pagamento.valorCentavos > 0)) {
    builder.pular(1).texto("Pague com Pix:");
    if (dados?.nomeRecebedorPix?.trim()) builder.texto(`Recebedor: ${dados.nomeRecebedorPix.trim()}`);
    builder.pular(1).qrCode(fechamento.pixBRCode).pular(1);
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

  if (resumo.taxaOnlineCentavos) {
    builder.texto(linhaDuasColunas("Taxa do app (10%)", formatCentavos(-resumo.taxaOnlineCentavos), largura));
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
  builder.negrito(true).texto("TOTAL CONFIRMADO")
    .texto(formatCentavos(resumo.totalVendidoCentavos)).negrito(false);

  return builder.pular(3).cortar().build();
}

/**
 * Fechamento do dia (seção 5.8): diferente do fechamento de caixa (por
 * sessão), soma os pagamentos do dia calendário inteiro — por forma de
 * pagamento e por canal (salão/retirada/delivery).
 */
export function montarFechamentoDoDia(dataIso: string, fechamento: FechamentoDoDia, largura = LARGURA_58MM, diario?: RelatorioDiario): Buffer {
  const builder = new EscPosBuilder()
    .alinhar("centro")
    .negrito(true)
    .texto("PIZZARIA CASTELINHO")
    .texto("RELATORIO DIARIO")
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

  if (diario) {
    builder.linhaSeparadora(largura).texto('PIZZAS POR TAMANHO');
    for(const item of diario.itensVendidos.pizzasPorTamanho)builder.texto(linhaDuasColunas(item.tamanhoNome+' x'+item.quantidade,formatCentavos(item.totalCentavos),largura));
    builder.texto('Total de pizzas: '+diario.itensVendidos.quantidadePizzas);
    builder.linhaSeparadora(largura).texto('BEBIDAS E PRODUTOS');
    for(const item of diario.itensVendidos.produtosPorTamanho){builder.texto(item.quantidade+'x '+item.produtoNome+' - '+item.tamanhoNome);builder.texto(formatCentavos(item.totalCentavos));}
    builder.linhaSeparadora(largura).texto('SABORES POR TAMANHO');
    for(const item of diario.itensVendidos.saboresPorTamanho)builder.texto(item.quantidadeEquivalente.toLocaleString('pt-BR',{maximumFractionDigits:2})+'x '+item.saborNome+' - '+item.tamanhoNome);
    builder.texto('Itens de comandas fechadas no dia.');
    builder.texto('Valores antes de desconto/taxa.');
    builder.linhaSeparadora(largura).texto("DINHEIRO DO DIA");
    builder.texto(linhaDuasColunas("Suprimentos", formatCentavos(diario.suprimentosCentavos), largura));
    builder.texto(linhaDuasColunas("Sangrias", formatCentavos(diario.sangriasCentavos), largura));
    builder.linhaSeparadora(largura).texto("CUSTOS REGISTRADOS");
    builder.texto(linhaDuasColunas("Estoque vendido", formatCentavos(diario.financeiro.custoMercadoriasVendidasCentavos), largura));
    builder.texto(linhaDuasColunas("Equipe (liquido)", formatCentavos(diario.financeiro.custoFuncionariosLiquidoCentavos), largura));
    builder.texto(linhaDuasColunas("Taxa do app (10%)", formatCentavos(-diario.financeiro.taxaOnlineCentavos), largura));
    builder.texto("Resultado apos custos e taxa");
    builder.negrito(true).texto(formatCentavos(diario.financeiro.lucroLiquidoCentavos)).negrito(false);
    builder.texto(String(diario.pedidosAbertos) + " pedido(s) aberto(s) do dia");
    builder.texto("Periodo: dia calendario local");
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
