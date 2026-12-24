import { describe, expect, it } from "vitest";
import type {
  CaixaSessao,
  ComandaComItens,
  ComandaItem,
  FechamentoComandaResultado,
  Mesa,
  MovimentoCaixa,
  Pagamento,
  ResumoVendasCaixa,
  RelatorioDiario,
} from "@castelinho/shared";
import {
  montarFichaMesa,
  montarRelatorioCaixa,
  montarReciboFechamento,
  montarViaCliente,
  montarViaCozinha,
  montarViaEntregador,
  montarFechamentoDoDia,
} from "./layouts";

it('imprime as quantidades de pizzas por tamanho no relatório diário',()=>{
  const vendas={totalVendidoCentavos:70000,numeroComandas:1,ticketMedioCentavos:70000,totalPorForma:[],totalPorCanal:[]};
  const diario:RelatorioDiario={dataIso:'2026-11-25',geradoEm:'2026-11-25T12:00:00Z',vendas,suprimentosCentavos:0,sangriasCentavos:0,pedidosAbertos:0,
    financeiro:{dataInicio:'2026-11-25',dataFim:'2026-11-25',vendasCentavos:70000,custoMercadoriasVendidasCentavos:0,pagamentosFuncionariosCentavos:0,descontosFuncionariosCentavos:0,custoFuncionariosLiquidoCentavos:0,taxaOnlineCentavos:0,custosTotaisCentavos:0,lucroBrutoCentavos:70000,lucroLiquidoCentavos:70000,margemBrutaPercentual:100,margemLiquidaPercentual:100,comandas:1,lucroMedioPorComandaCentavos:70000},
    itensVendidos:{quantidadePizzas:13,quantidadeProdutos:0,pizzasPorTamanho:[{tamanhoId:1,tamanhoNome:'Pequena',quantidade:8,totalCentavos:40000},{tamanhoId:2,tamanhoNome:'Media',quantidade:5,totalCentavos:30000}],produtosPorTamanho:[],saboresPorTamanho:[]}};
  const texto=montarFechamentoDoDia(diario.dataIso,vendas,32,diario).toString('latin1');
  expect(texto).toContain('PIZZAS POR TAMANHO');expect(texto).toContain('Pequena x8');expect(texto).toContain('Media x5');expect(texto).toContain('Total de pizzas: 13');
});

function itemPizza(overrides: Partial<ComandaItem> = {}): ComandaItem {
  return {
    id: 1,
    comandaId: 10,
    tipo: "pizza",
    produtoId: null,
    produtoNome: null,
    tamanhoId: 3,
    tamanhoNome: "Grande",
    bordaId: 1,
    bordaNome: "Catupiry",
    quantidade: 1,
    precoUnitarioCentavos: 6000,
    status: "pendente",
    canceladoEm: null,
    canceladoMotivo: null,
    sabores: [
      { saborId: 1, nome: "Calabresa", fracao: 0.5 },
      { saborId: 2, nome: "Portuguesa", fracao: 0.5 },
    ],
    adicionais: [],
    observacoes: ["sem cebola"],
    ...overrides,
  };
}

function comandaMesa(itens: ComandaItem[], taxaEntregaCentavos: number | null = null): ComandaComItens {
  const totalItensCentavos = itens
    .filter((i) => i.canceladoEm == null)
    .reduce((acc, i) => acc + i.precoUnitarioCentavos * i.quantidade, 0);
  return {
    id: 10,
    tipo: "mesa",
    mesaId: 4,
    clienteId: null,
    enderecoId: null,
    taxaEntregaCentavos,
    status: "aberta",
    observacoes: null,
    abertaEm: "2026-08-11T12:00:00.000Z",
    fechadaEm: null,
    itens,
    totalCentavos: totalItensCentavos + (taxaEntregaCentavos ?? 0),
  };
}

it("imprime dois brindes por duas pizzas em todas as vias, sem contar bebida cancelada", () => {
  const brinde = itemPizza({ id: 3, tipo: "produto", produtoNome: "Guarana 1 litro", bebidaPromocional: "guarana", precoUnitarioCentavos: 0, sabores: [], observacoes: [], bordaNome: null });
  const comanda = { ...comandaMesa([itemPizza(), itemPizza({ id: 2 }), brinde, { ...brinde, id: 4 }, { ...brinde, id: 5, canceladoEm: "2026-08-11T12:05:00Z" }]), tipo: "delivery" as const };
  const vias = [montarViaCozinha(comanda), montarViaCliente(comanda), montarViaEntregador(comanda, { enderecoOuObservacao: "Rua A", valorAReceberCentavos: 12000 }), montarReciboFechamento(comanda, fechamento({ totalOriginalCentavos: 12000, totalDevidoCentavos: 12000 }))];
  for (const via of vias) {
    const texto = via.toString("latin1");
    expect(texto.match(/1x Guarana 1 litro/g)).toHaveLength(2);
    expect(texto.match(/BRINDE - GRATIS/g)).toHaveLength(2);
    expect(texto).toContain("TOTAL DE REFRIS GRATIS: 2");
    expect(texto).toContain("R$ 0,00");
    expect(texto).toContain("R$ 120,00");
  }
});

describe("montarViaCozinha", () => {
  it.each(["mesa", "balcao", "retirada"] as const)("não imprime endereço na cozinha para %s, mesmo com dados fornecidos", (tipo) => {
    const comanda = { ...comandaMesa([itemPizza()]), tipo };
    const texto = montarViaCozinha(comanda, 32, { enderecoOuObservacao: "Rua exclusiva da entrega", complemento: "Casa 2", referencia: "Portao verde" }).toString("latin1");
    expect(texto).not.toContain("Rua exclusiva da entrega");
    expect(texto).not.toContain("ENDEREÇO");
    expect(texto).not.toContain("Casa 2");
    expect(texto).not.toContain("Portao verde");
    expect(texto).toContain("1/2 Calabresa\n1/2 Portuguesa");
  });

  it("mostra mesa, sabores em linhas separadas, observações e valores", () => {
    const texto = montarViaCozinha(comandaMesa([itemPizza()])).toString("latin1");
    expect(texto).toContain("MESA 4");
    expect(texto).toContain("1/2 Calabresa\n1/2 Portuguesa");
    expect(texto).toContain("sem cebola");
    expect(texto).toContain("R$ 60,00");
  });

  it("não imprime item cancelado", () => {
    const cancelado = itemPizza({ id: 2, canceladoEm: "2026-08-11T12:05:00.000Z" });
    const texto = montarViaCozinha(comandaMesa([itemPizza(), cancelado])).toString("latin1");
    const ocorrencias = texto.match(/Calabresa/g) ?? [];
    expect(ocorrencias).toHaveLength(1);
  });
});

describe("montarViaCliente", () => {
  it("imprime a logo centralizada nas vias do cliente e da cozinha", () => {
    const comanda = comandaMesa([itemPizza()]);
    const viaCliente = montarViaCliente(comanda);
    const raster = Buffer.from([0x1d, 0x76, 0x30, 0]);
    expect(viaCliente.indexOf(raster)).toBe(5);
    expect(viaCliente.subarray(2, 5)).toEqual(Buffer.from([0x1b, 0x61, 1]));
    expect(viaCliente.readUInt16LE(9)).toBe(36);
    const fimDaImagem = 13 + 36 * viaCliente.readUInt16LE(11);
    expect(viaCliente.subarray(fimDaImagem).toString("latin1")).toContain("PIZZARIA CASTELINHO");
    expect(montarViaCozinha(comanda).includes(raster)).toBe(true);
  });
  it("mostra itens com preço e o total", () => {
    const texto = montarViaCliente(comandaMesa([itemPizza()]), 48).toString("latin1");
    expect(texto).toContain("1/2 Calabresa\n1/2 Portuguesa");
    expect(texto).toContain("R$ 60,00");
    expect(texto).toContain("TOTAL");
  });

  it("preserva os sabores completos na bobina estreita e coloca o preço em linha própria", () => {
    const texto = montarViaCliente(comandaMesa([itemPizza()]), 32).toString("latin1");
    expect(texto).toContain("1/2 Calabresa\n1/2 Portuguesa\n");
    expect(texto).toContain("R$ 60,00");
  });

  it("exclui itens cancelados do total impresso", () => {
    const cancelado = itemPizza({ id: 2, precoUnitarioCentavos: 9999, canceladoEm: "2026-08-11T12:05:00.000Z" });
    const comanda = comandaMesa([itemPizza(), cancelado]);
    const texto = montarViaCliente(comanda).toString("latin1");
    expect(comanda.totalCentavos).toBe(6000);
    expect(texto).toContain("R$ 60,00");
  });

  it("mostra a taxa de entrega como linha própria e soma no total (delivery)", () => {
    const comanda = comandaMesa([itemPizza()], 800);
    const texto = montarViaCliente(comanda).toString("latin1");
    expect(comanda.totalCentavos).toBe(6800);
    expect(texto).toContain("Taxa de entrega");
    expect(texto).toContain("R$ 8,00");
    expect(texto).toContain("R$ 68,00");
  });

  it("não mostra linha de taxa de entrega quando não é delivery", () => {
    const texto = montarViaCliente(comandaMesa([itemPizza()])).toString("latin1");
    expect(texto).not.toContain("Taxa de entrega");
  });
});

describe("montarViaEntregador", () => {
  it("mostra endereço, telefone, valor a receber e troco", () => {
    const comanda = { ...comandaMesa([itemPizza()]), tipo: "delivery" as const, mesaId: null };
    const texto = montarViaEntregador(comanda, {
      enderecoOuObservacao: "Rua das Flores, 123 - apto 4",
      telefoneCliente: "(11) 90000-0000",
      valorAReceberCentavos: 6000,
      trocoParaCentavos: 4000,
    }).toString("latin1");

    expect(texto).toContain("Rua das Flores, 123 - apto 4");
    expect(texto).toContain("(11) 90000-0000");
    expect(texto).toContain("R$ 60,00");
    expect(texto).toContain("R$ 40,00");
  });

  it("mostra aviso quando endereço não foi informado", () => {
    const comanda = { ...comandaMesa([itemPizza()]), tipo: "delivery" as const, mesaId: null };
    const texto = montarViaEntregador(comanda, {
      enderecoOuObservacao: "  ",
      valorAReceberCentavos: 6000,
    }).toString("latin1");
    expect(texto).toContain("(não informado)");
  });

  it("mostra complemento e referência quando informados", () => {
    const comanda = { ...comandaMesa([itemPizza()]), tipo: "delivery" as const, mesaId: null };
    const texto = montarViaEntregador(comanda, {
      enderecoOuObservacao: "Rua das Flores, 123",
      complemento: "Bloco B, apto 45",
      referencia: "Portão azul, perto do mercado",
      valorAReceberCentavos: 6000,
    }).toString("latin1");
    expect(texto).toContain("Bloco B, apto 45");
    expect(texto).toContain("REF: Portão azul, perto do mercado");
  });
});

function pagamento(overrides: Partial<Pagamento> = {}): Pagamento {
  return {
    id: 1,
    comandaId: 10,
    forma: "dinheiro",
    valorCentavos: 6000,
    trocoCentavos: null,
    createdAt: "2026-08-11T12:10:00.000Z",
    ...overrides,
  };
}

function fechamento(overrides: Partial<FechamentoComandaResultado> = {}): FechamentoComandaResultado {
  return {
    comanda: { ...comandaMesa([itemPizza()]) },
    totalOriginalCentavos: 6000,
    descontoCentavos: 0,
    taxaServicoCentavos: 0,
    totalDevidoCentavos: 6000,
    pagamentos: [pagamento()],
    pixBRCode: null,
    ...overrides,
  };
}

describe("montarReciboFechamento", () => {
  it.each([null, "000201-Pix-de-teste"])("mantém a logo no topo com ou sem QR (%s)", (pixBRCode) => {
    const recibo = montarReciboFechamento(comandaMesa([itemPizza()]), fechamento({ pixBRCode, pagamentos: [pagamento({ forma: "pix" })] }));
    expect(recibo.subarray(5, 9)).toEqual(Buffer.from([0x1d, 0x76, 0x30, 0]));
    expect(recibo.toString("latin1").includes("Pague com Pix:")).toBe(pixBRCode != null);
  });
  it("mostra subtotal, total e a forma de pagamento", () => {
    const texto = montarReciboFechamento(comandaMesa([itemPizza()]), fechamento()).toString("latin1");
    expect(texto).toContain("Subtotal");
    expect(texto).toContain("TOTAL");
    expect(texto).toContain("Dinheiro");
    expect(texto).toContain("R$ 60,00");
  });

  it("mostra desconto e taxa de serviço quando aplicados", () => {
    const texto = montarReciboFechamento(
      comandaMesa([itemPizza()]),
      fechamento({
        descontoCentavos: 600,
        taxaServicoCentavos: 540,
        totalDevidoCentavos: 5940,
        pagamentos: [pagamento({ valorCentavos: 5940 })],
      }),
    ).toString("latin1");

    expect(texto).toContain("Desconto");
    expect(texto).toContain("-R$ 6,00");
    expect(texto).toContain("Taxa de serviço");
    expect(texto).toContain("R$ 5,40");
  });

  it("não mostra linha de desconto/taxa quando são zero", () => {
    const texto = montarReciboFechamento(comandaMesa([itemPizza()]), fechamento()).toString("latin1");
    expect(texto).not.toContain("Desconto");
    expect(texto).not.toContain("Taxa de serviço");
  });

  it("mostra a taxa de entrega quando a comanda é delivery", () => {
    const comandaDelivery = comandaMesa([itemPizza()], 800);
    const texto = montarReciboFechamento(
      comandaDelivery,
      fechamento({
        totalOriginalCentavos: 6800,
        totalDevidoCentavos: 6800,
        pagamentos: [pagamento({ valorCentavos: 6800 })],
      }),
    ).toString("latin1");
    expect(texto).toContain("Taxa de entrega");
    expect(texto).toContain("R$ 8,00");
  });

  it("mostra o troco de um pagamento em dinheiro", () => {
    const texto = montarReciboFechamento(
      comandaMesa([itemPizza()]),
      fechamento({ pagamentos: [pagamento({ trocoCentavos: 400 })] }),
    ).toString("latin1");
    expect(texto).toContain("Troco");
    expect(texto).toContain("R$ 4,00");
  });

  it("lista múltiplas formas de pagamento", () => {
    const texto = montarReciboFechamento(
      comandaMesa([itemPizza()]),
      fechamento({
        pagamentos: [
          pagamento({ forma: "dinheiro", valorCentavos: 4000 }),
          pagamento({ id: 2, forma: "pix", valorCentavos: 2000 }),
        ],
      }),
    ).toString("latin1");
    expect(texto).toContain("Dinheiro");
    expect(texto).toContain("Pix");
    expect(texto).toContain("R$ 40,00");
    expect(texto).toContain("R$ 20,00");
  });

  it("não imprime QR nem texto de Pix quando o BRCode ainda não foi montado", () => {
    const texto = montarReciboFechamento(comandaMesa([itemPizza()]), fechamento()).toString("latin1");
    expect(texto).not.toContain("Pague com Pix");
  });

  it("imprime o QR code com os dados do Pix quando o BRCode vem preenchido", () => {
    const brCode = "00020126360014BR.GOV.BCB.PIX";
    const texto = montarReciboFechamento(
      comandaMesa([itemPizza()]),
      fechamento({ pixBRCode: brCode, pagamentos: [pagamento({ forma: "pix" })] }),
    ).toString("latin1");
    expect(texto).toContain("Pague com Pix");
    expect(texto).toContain(brCode);
  });

  const PULSO_GAVETA = Buffer.from([0x1b, 0x70, 0, 25, 250]);

  it("abre a gaveta quando alguma forma de pagamento foi em dinheiro", () => {
    const buffer = montarReciboFechamento(
      comandaMesa([itemPizza()]),
      fechamento({
        pagamentos: [pagamento({ forma: "dinheiro" }), pagamento({ id: 2, forma: "pix", valorCentavos: 0 })],
      }),
    );
    expect(buffer.includes(PULSO_GAVETA)).toBe(true);
  });

  it("não abre a gaveta quando nenhuma forma de pagamento foi em dinheiro", () => {
    const buffer = montarReciboFechamento(
      comandaMesa([itemPizza()]),
      fechamento({ pagamentos: [pagamento({ forma: "pix" })] }),
    );
    expect(buffer.includes(PULSO_GAVETA)).toBe(false);
  });
});

function caixaSessao(overrides: Partial<CaixaSessao> = {}): CaixaSessao {
  return {
    id: 1,
    status: "fechada",
    abertaEm: "2026-08-12T08:00:00.000Z",
    fechadaEm: "2026-08-12T20:00:00.000Z",
    valorAberturaCentavos: 10000,
    valorFechamentoInformadoCentavos: 14800,
    valorFechamentoEsperadoCentavos: 15000,
    diferencaCentavos: -200,
    ...overrides,
  };
}

function resumoVendas(overrides: Partial<ResumoVendasCaixa> = {}): ResumoVendasCaixa {
  return {
    totalVendidoCentavos: 8000,
    numeroComandas: 2,
    totalPorForma: [
      { forma: "dinheiro", totalCentavos: 5000 },
      { forma: "pix", totalCentavos: 3000 },
    ],
    ...overrides,
  };
}

function movimentoCaixa(overrides: Partial<MovimentoCaixa> = {}): MovimentoCaixa {
  return {
    id: 1,
    tipo: "sangria",
    valorCentavos: 4000,
    motivo: "Retirada pro cofre",
    createdAt: "2026-08-12T15:00:00.000Z",
    ...overrides,
  };
}

describe("montarRelatorioCaixa", () => {
  it("mostra total vendido, nº de comandas e o total por forma de pagamento", () => {
    const texto = montarRelatorioCaixa(caixaSessao(), resumoVendas(), []).toString("latin1");
    expect(texto).toContain("TOTAL VENDIDO");
    expect(texto).toContain("R$ 80,00");
    expect(texto).toContain("2 comanda(s) fechada(s)");
    expect(texto).toContain("Dinheiro");
    expect(texto).toContain("R$ 50,00");
    expect(texto).toContain("Pix");
    expect(texto).toContain("R$ 30,00");
  });

  it("avisa quando não houve nenhuma venda na sessão", () => {
    const texto = montarRelatorioCaixa(
      caixaSessao(),
      resumoVendas({ totalVendidoCentavos: 0, numeroComandas: 0, totalPorForma: [] }),
      [],
    ).toString("latin1");
    expect(texto).toContain("Nenhuma venda nesta sessão");
  });

  it("lista sangrias e suprimentos com o sinal certo e soma os totais", () => {
    const texto = montarRelatorioCaixa(caixaSessao(), resumoVendas(), [
      movimentoCaixa({ id: 1, tipo: "sangria", valorCentavos: 4000, motivo: "Cofre" }),
      movimentoCaixa({ id: 2, tipo: "suprimento", valorCentavos: 1000, motivo: "Troco extra" }),
    ]).toString("latin1");

    expect(texto).toContain("-R$ 40,00");
    expect(texto).toContain("Cofre");
    expect(texto).toContain("Troco extra");
    // Total de sangrias no rodapé (linha "Sangrias") também soma R$ 40,00.
    expect(texto).toContain("Sangrias");
    expect(texto).toContain("Suprimentos");
    expect(texto).toContain("R$ 10,00");
  });

  it("mostra o total recebido junto aos valores de conferencia", () => {
    const texto = montarRelatorioCaixa(
      caixaSessao({ valorFechamentoEsperadoCentavos: 15000, valorFechamentoInformadoCentavos: 14800, diferencaCentavos: -200 }),
      resumoVendas(),
      [],
    ).toString("latin1");
    expect(texto).toContain("Esperado em dinheiro");
    expect(texto).toContain("R$ 150,00");
    expect(texto).toContain("Contado na gaveta");
    expect(texto).toContain("R$ 148,00");
    expect(texto).toContain("TOTAL CONFIRMADO");
    expect(texto).toContain("R$ 80,00");
    expect(texto).not.toContain("Faltando");
  });

  it("mostra o total recebido quando o caixa confere", () => {
    const texto = montarRelatorioCaixa(caixaSessao({ diferencaCentavos: 0 }), resumoVendas(), []).toString(
      "latin1",
    );
    expect(texto).toContain("TOTAL CONFIRMADO");
  });
});

describe("montarFichaMesa", () => {
  const mesa: Mesa = { id: 7, numero: 7, nome: null, capacidade: 4, status: "livre" };

  it("mostra o número da mesa e imprime o QR code com a URL completa", () => {
    const url = "http://192.168.0.10:8420/display/?tela=mesa&mesaId=7&numero=7";
    const buffer = montarFichaMesa(mesa, url);
    const texto = buffer.toString("latin1");

    expect(texto).toContain("MESA 7");
    expect(texto).toContain(url);
  });

  it("aceita larguras diferentes sem quebrar", () => {
    const buffer = montarFichaMesa(mesa, "http://192.168.0.10:8420/display/?tela=mesa&mesaId=7&numero=7", 48);
    expect(buffer.length).toBeGreaterThan(0);
  });
});


it("centraliza o tamanho ampliado e imprime pagamento Pix na cozinha", () => {
  const dados = montarViaCozinha(comandaMesa([itemPizza()]), 32, {formaPagamento: "pix", pixBRCode: "PIX-TESTE"});
  const texto = dados.toString("latin1");
  expect(texto).toContain("Pagamento: Pix");
  expect(texto).toContain("PIX-TESTE");
  expect(texto).toContain("\x1ba\x01\x1d!\x11");
  expect(texto).toContain("1/2 Calabresa");
  expect(texto).toContain("1/2 Portuguesa");
});
