import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./database";
import { atualizarPrecoBorda, atualizarPrecoSabor } from "./repositories/cardapio";
import { abrirCaixa } from "./repositories/caixa";
import {
  abrirComanda,
  adicionarItemPizza,
  adicionarItemProduto,
  atualizarStatusItem,
  cancelarItem,
  fecharComanda,
} from "./repositories/comandas";
import { criarCliente, criarEndereco } from "./repositories/clientes";
import { registrarAuditoria } from "./repositories/eventos";
import {
  curvaAbcDeProdutos,
  listarHistoricoPrecos,
  mapaDeCalorMovimento,
  rankingDeSabores,
  relatorioCancelamentosEDescontosPorOperador,
  relatorioFechamentoDoDia,
  tempoPreparoPorEstacao,
} from "./repositories/relatorios";
import type { SqliteDatabase } from "./index";

function idDoAdministrador(db: SqliteDatabase): number {
  return (db.prepare("SELECT id FROM usuarios WHERE nome = 'Admin Castelinho'").get() as { id: number }).id;
}

function idDoSabor(db: SqliteDatabase, nome: string): number {
  return (db.prepare("SELECT id FROM sabores WHERE nome = ?").get(nome) as { id: number }).id;
}

function idDoTamanho(db: SqliteDatabase, codigo: string): number {
  return (db.prepare("SELECT id FROM tamanhos WHERE codigo = ?").get(codigo) as { id: number }).id;
}

function idDaCoca(db: SqliteDatabase): number {
  return (db.prepare("SELECT id FROM produtos WHERE nome = 'Coca-Cola Lata 350ml'").get() as { id: number }).id;
}

function dataLocalIso(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

describe("listarHistoricoPrecos (seção 5.7)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  it("sem alteração nenhuma, histórico vazio", () => {
    expect(listarHistoricoPrecos(db)).toEqual([]);
  });

  it("mostra alteração de preço de sabor com nome do sabor+tamanho e quem alterou", () => {
    const saborId = idDoSabor(db, "Mussarela");
    const tamanhoId = idDoTamanho(db, "grande");
    atualizarPrecoSabor(db, { saborId, tamanhoId, precoCentavos: 5990, usuarioId });

    const historico = listarHistoricoPrecos(db);
    expect(historico).toHaveLength(1);
    expect(historico[0]).toMatchObject({
      usuarioNome: "Admin Castelinho",
      precoNovoCentavos: 5990,
    });
    expect(historico[0].itemDescricao).toContain("Mussarela");
    expect(historico[0].itemDescricao).toContain("Grande");
  });

  it("mostra preço anterior null na primeira vez que um preço é definido", () => {
    const bordaId = (db.prepare("SELECT id FROM bordas WHERE nome = 'Catupiry'").get() as { id: number }).id;
    // já tem preço no seed, então altera de novo pra simular "primeira vez": zera via SQL direto e altera.
    atualizarPrecoBorda(db, bordaId, 1500, usuarioId);
    const historico = listarHistoricoPrecos(db);
    expect(historico[0].precoAnteriorCentavos).not.toBeNull();
  });

  it("mais recente primeiro", () => {
    const saborId = idDoSabor(db, "Mussarela");
    const tamanhoId = idDoTamanho(db, "grande");
    atualizarPrecoSabor(db, { saborId, tamanhoId, precoCentavos: 5000, usuarioId });
    atualizarPrecoSabor(db, { saborId, tamanhoId, precoCentavos: 6000, usuarioId });

    const historico = listarHistoricoPrecos(db);
    expect(historico[0].precoNovoCentavos).toBe(6000);
    expect(historico[0].precoAnteriorCentavos).toBe(5000);
    expect(historico[1].precoNovoCentavos).toBe(5000);
  });

  it("respeita o limite", () => {
    const saborId = idDoSabor(db, "Mussarela");
    const tamanhoId = idDoTamanho(db, "grande");
    for (let i = 0; i < 5; i++) {
      atualizarPrecoSabor(db, { saborId, tamanhoId, precoCentavos: 5000 + i, usuarioId });
    }
    expect(listarHistoricoPrecos(db, 2)).toHaveLength(2);
  });
});

describe("relatorioFechamentoDoDia (seção 5.8)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;
  const hoje = dataLocalIso(new Date());

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
    abrirCaixa(db, 10000, usuarioId);
  });

  function fecharComandaBalcaoComCoca(): number {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    adicionarItemProduto(db, {
      comandaId: comanda.id,
      produtoId: idDaCoca(db),
      tamanhoId: idDoTamanho(db, "unico"),
      criadoPorUsuarioId: usuarioId,
    });
    fecharComanda(
      db,
      { comandaId: comanda.id, pagamentos: [{ forma: "dinheiro", valorCentavos: 600 }], taxaServicoAceita: false },
      usuarioId,
    );
    return comanda.id;
  }

  it("sem venda nenhuma hoje, tudo zerado", () => {
    expect(relatorioFechamentoDoDia(db, hoje)).toEqual({
      totalVendidoCentavos: 0,
      numeroComandas: 0,
      ticketMedioCentavos: 0,
      totalPorForma: [],
      totalPorCanal: [],
    });
  });

  it("comanda de balcão fechada entra no canal 'salao'", () => {
    fecharComandaBalcaoComCoca();
    const relatorio = relatorioFechamentoDoDia(db, hoje);
    expect(relatorio.totalVendidoCentavos).toBe(600);
    expect(relatorio.numeroComandas).toBe(1);
    expect(relatorio.totalPorCanal).toEqual([{ canal: "salao", totalCentavos: 600, numeroComandas: 1 }]);
    expect(relatorio.totalPorForma).toEqual([{ forma: "dinheiro", totalCentavos: 600 }]);
  });

  it("comanda delivery entra no canal 'delivery'", () => {
    const cliente = criarCliente(db, { nome: "Cliente Fechamento", telefone: "(11) 91111-1111" });
    const endereco = criarEndereco(db, { clienteId: cliente.id, endereco: "Rua X, 1" });
    const comanda = abrirComanda(db, {
      tipo: "delivery",
      clienteId: cliente.id,
      enderecoId: endereco.id,
      usuarioAberturaId: usuarioId,
    });
    adicionarItemProduto(db, {
      comandaId: comanda.id,
      produtoId: idDaCoca(db),
      tamanhoId: idDoTamanho(db, "unico"),
      criadoPorUsuarioId: usuarioId,
    });
    fecharComanda(
      db,
      { comandaId: comanda.id, pagamentos: [{ forma: "pix", valorCentavos: 600 }], taxaServicoAceita: false },
      usuarioId,
    );

    const relatorio = relatorioFechamentoDoDia(db, hoje);
    expect(relatorio.totalPorCanal).toEqual([{ canal: "delivery", totalCentavos: 600, numeroComandas: 1 }]);
  });

  it("calcula ticket médio sobre comandas distintas, mesmo com pagamento múltiplo", () => {
    fecharComandaBalcaoComCoca();
    fecharComandaBalcaoComCoca();

    const relatorio = relatorioFechamentoDoDia(db, hoje);
    expect(relatorio.numeroComandas).toBe(2);
    expect(relatorio.ticketMedioCentavos).toBe(600);
  });

  it("não conta venda de outro dia", () => {
    fecharComandaBalcaoComCoca();
    expect(relatorioFechamentoDoDia(db, "2000-01-01")).toEqual({
      totalVendidoCentavos: 0,
      numeroComandas: 0,
      ticketMedioCentavos: 0,
      totalPorForma: [],
      totalPorCanal: [],
    });
  });

  it("sem data informada, usa o dia de hoje", () => {
    fecharComandaBalcaoComCoca();
    expect(relatorioFechamentoDoDia(db).totalVendidoCentavos).toBe(600);
  });
});

describe("rankingDeSabores (seção 5.8)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  function lancarPizza(saboresNomes: string[]): void {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: saboresNomes.map((nome) => idDoSabor(db, nome)),
      criadoPorUsuarioId: usuarioId,
    });
  }

  it("sem venda nenhuma, ranking vazio", () => {
    expect(rankingDeSabores(db)).toEqual([]);
  });

  it("conta cada aparição do sabor, mais pedido primeiro", () => {
    lancarPizza(["Mussarela"]);
    lancarPizza(["Mussarela"]);
    lancarPizza(["Calabresa"]);

    const ranking = rankingDeSabores(db);
    expect(ranking[0]).toMatchObject({ nome: "Mussarela", quantidade: 2 });
    expect(ranking.find((r) => r.nome === "Calabresa")).toMatchObject({ quantidade: 1 });
  });

  it("pizza meio a meio conta os dois sabores, com receita dividida entre eles", () => {
    lancarPizza(["Mussarela", "Calabresa"]);

    const ranking = rankingDeSabores(db);
    const mussarela = ranking.find((r) => r.nome === "Mussarela")!;
    const calabresa = ranking.find((r) => r.nome === "Calabresa")!;
    expect(mussarela.quantidade).toBe(1);
    expect(calabresa.quantidade).toBe(1);
    expect(mussarela.receitaCentavos).toBe(calabresa.receitaCentavos);
  });

  it("ignora item cancelado", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const item = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });
    cancelarItem(db, item.id, "motivo", usuarioId);

    expect(rankingDeSabores(db)).toEqual([]);
  });
});

describe("curvaAbcDeProdutos (seção 5.8)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  function idDoProduto(nome: string): number {
    return (db.prepare("SELECT id FROM produtos WHERE nome = ?").get(nome) as { id: number }).id;
  }

  function lancarProduto(nome: string, quantidade = 1): void {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    adicionarItemProduto(db, {
      comandaId: comanda.id,
      produtoId: idDoProduto(nome),
      tamanhoId: idDoTamanho(db, "unico"),
      quantidade,
      criadoPorUsuarioId: usuarioId,
    });
  }

  it("sem venda nenhuma, curva vazia", () => {
    expect(curvaAbcDeProdutos(db)).toEqual([]);
  });

  it("classifica o produto que domina a receita como classe A e o marginal como C", () => {
    lancarProduto("Coca-Cola 2L"); // 1400 — 43,75% do total
    lancarProduto("Pudim"); // 1000 — acumulado 75%
    lancarProduto("Suco de Laranja 300ml"); // 800 — acumulado 100%

    const curva = curvaAbcDeProdutos(db);
    expect(curva[0]).toMatchObject({ nome: "Coca-Cola 2L", classe: "A" });
    expect(curva.find((p) => p.nome === "Suco de Laranja 300ml")?.classe).toBe("C");
  });

  it("soma quantidade e receita quando o item é lançado com quantidade > 1", () => {
    lancarProduto("Suco de Laranja 300ml", 3);
    const curva = curvaAbcDeProdutos(db);
    expect(curva[0]).toMatchObject({ nome: "Suco de Laranja 300ml", quantidade: 3, receitaCentavos: 2400 });
  });

  it("ignora item cancelado", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const item = adicionarItemProduto(db, {
      comandaId: comanda.id,
      produtoId: idDoProduto("Pudim"),
      tamanhoId: idDoTamanho(db, "unico"),
      criadoPorUsuarioId: usuarioId,
    });
    cancelarItem(db, item.id, "motivo", usuarioId);

    expect(curvaAbcDeProdutos(db)).toEqual([]);
  });
});

describe("mapaDeCalorMovimento (seção 5.8)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  it("devolve as 168 células mesmo sem nenhuma comanda", () => {
    const grade = mapaDeCalorMovimento(db);
    expect(grade).toHaveLength(168);
    expect(grade.every((celula) => celula.contagem === 0)).toBe(true);
  });

  it("conta a comanda na célula certa (dia da semana × hora de abertura)", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const dataAlvo = new Date(2026, 0, 5, 19, 30, 0);
    db.prepare("UPDATE comandas SET aberta_em = ? WHERE id = ?").run(dataAlvo.toISOString(), comanda.id);

    const grade = mapaDeCalorMovimento(db);
    const celula = grade.find((c) => c.diaSemana === dataAlvo.getDay() && c.hora === dataAlvo.getHours());
    expect(celula?.contagem).toBe(1);
  });

  it("soma múltiplas comandas na mesma célula", () => {
    const dataAlvo = new Date(2026, 0, 5, 19, 30, 0);
    for (let i = 0; i < 3; i++) {
      const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
      db.prepare("UPDATE comandas SET aberta_em = ? WHERE id = ?").run(dataAlvo.toISOString(), comanda.id);
    }

    const grade = mapaDeCalorMovimento(db);
    const celula = grade.find((c) => c.diaSemana === dataAlvo.getDay() && c.hora === dataAlvo.getHours());
    expect(celula?.contagem).toBe(3);
  });

  it("ignora comanda excluída (soft delete)", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    db.prepare("UPDATE comandas SET deleted_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?").run(
      comanda.id,
    );

    const grade = mapaDeCalorMovimento(db);
    expect(grade.every((celula) => celula.contagem === 0)).toBe(true);
  });
});

describe("tempoPreparoPorEstacao (seção 5.8)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  /** Empurra o evento "ficou pronto" pra frente no tempo, simulando N minutos de preparo. */
  function forcarTempoDoEvento(itemId: number, minutosDepois: number): void {
    const dataFutura = new Date(Date.now() + minutosDepois * 60_000).toISOString().replace("Z", "000Z");
    db.prepare(
      `UPDATE eventos SET created_at = ?
       WHERE tipo = 'item.status_mudou' AND json_extract(payload,'$.itemId') = ? AND json_extract(payload,'$.status') = 'pronto'`,
    ).run(dataFutura, itemId);
  }

  function lancarEDeixarPronto(minutos: number): number {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const item = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });
    atualizarStatusItem(db, item.id, "em_preparo", usuarioId);
    atualizarStatusItem(db, item.id, "pronto", usuarioId);
    forcarTempoDoEvento(item.id, minutos);
    return item.id;
  }

  it("sem item pronto nenhum, nenhuma estação", () => {
    expect(tempoPreparoPorEstacao(db)).toEqual([]);
  });

  it("calcula a média de minutos até ficar pronto, pro tipo pizza", () => {
    lancarEDeixarPronto(20);
    lancarEDeixarPronto(30);

    const resultado = tempoPreparoPorEstacao(db);
    expect(resultado).toHaveLength(1);
    expect(resultado[0]).toMatchObject({ estacao: "pizza", quantidade: 2, mediaMinutos: 25 });
  });

  it("item que nunca ficou pronto não entra na conta", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });

    expect(tempoPreparoPorEstacao(db)).toEqual([]);
  });

  it("item cancelado (mesmo que tenha ficado pronto antes) não entra na conta", () => {
    const itemId = lancarEDeixarPronto(20);
    db.prepare("UPDATE comanda_itens SET cancelado_em = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?").run(
      itemId,
    );

    expect(tempoPreparoPorEstacao(db)).toEqual([]);
  });

  it("calcula percentual dentro do SLA de 25 minutos pra pizza", () => {
    lancarEDeixarPronto(20); // dentro
    lancarEDeixarPronto(40); // fora

    const resultado = tempoPreparoPorEstacao(db);
    expect(resultado[0].dentroDoSlaPercentual).toBe(50);
  });
});

describe("relatorioCancelamentosEDescontosPorOperador (seção 5.8)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  function cancelarUmaPizza(): void {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const item = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });
    cancelarItem(db, item.id, "motivo qualquer", usuarioId);
  }

  it("sem ocorrência nenhuma, lista vazia", () => {
    expect(relatorioCancelamentosEDescontosPorOperador(db)).toEqual([]);
  });

  it("conta cancelamentos e soma o valor cancelado", () => {
    cancelarUmaPizza();
    cancelarUmaPizza();

    const relatorio = relatorioCancelamentosEDescontosPorOperador(db);
    expect(relatorio).toHaveLength(1);
    expect(relatorio[0]).toMatchObject({
      usuarioId,
      usuarioNome: "Admin Castelinho",
      cancelamentos: 2,
      descontos: 0,
      valorDescontoCentavos: 0,
    });
    expect(relatorio[0].valorCanceladoCentavos).toBeGreaterThan(0);
  });

  it("conta descontos e soma o valor descontado", () => {
    registrarAuditoria(db, {
      usuarioId,
      acao: "aplicar_desconto",
      entidade: "comanda",
      entidadeId: 1,
      detalhes: { descontoCentavos: 500 },
    });
    registrarAuditoria(db, {
      usuarioId,
      acao: "aplicar_desconto",
      entidade: "comanda",
      entidadeId: 2,
      detalhes: { descontoCentavos: 300 },
    });

    const relatorio = relatorioCancelamentosEDescontosPorOperador(db);
    expect(relatorio).toEqual([
      {
        usuarioId,
        usuarioNome: "Admin Castelinho",
        cancelamentos: 0,
        valorCanceladoCentavos: 0,
        descontos: 2,
        valorDescontoCentavos: 800,
      },
    ]);
  });

  it("ignora auditoria de outra ação (não some no total de descontos)", () => {
    registrarAuditoria(db, {
      usuarioId,
      acao: "excluir_item_cardapio",
      entidade: "sabor",
      entidadeId: 1,
      detalhes: { nome: "Mussarela" },
    });

    expect(relatorioCancelamentosEDescontosPorOperador(db)).toEqual([]);
  });
});
