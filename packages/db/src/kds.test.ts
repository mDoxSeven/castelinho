import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./database";
import {
  abrirComanda,
  adicionarItemPizza,
  adicionarItemProduto,
  atualizarStatusItem,
  listarComandasProntas,
  listarItensParaKds,
} from "./repositories/comandas";
import { enfileirarImpressao, marcarFalhou } from "./repositories/filaImpressao";
import { salvarImpressora } from "./repositories/impressoras";
import type { SqliteDatabase } from "./index";

function idDoSabor(db: SqliteDatabase, nome: string): number {
  return (db.prepare("SELECT id FROM sabores WHERE nome = ?").get(nome) as { id: number }).id;
}

function idDoTamanho(db: SqliteDatabase, codigo: string): number {
  return (db.prepare("SELECT id FROM tamanhos WHERE codigo = ?").get(codigo) as { id: number }).id;
}

function idDoAdministrador(db: SqliteDatabase): number {
  return (db.prepare("SELECT id FROM usuarios WHERE nome = 'Admin Castelinho'").get() as { id: number }).id;
}

describe("listarItensParaKds / atualizarStatusItem", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  it("lista itens ativos com descrição pronta pra tela da cozinha", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const item = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      observacoes: ["bem assada"],
      criadoPorUsuarioId: usuarioId,
    });

    const fila = listarItensParaKds(db);
    const entrada = fila.find((i) => i.itemId === item.id);
    expect(entrada).toBeDefined();
    expect(entrada?.descricao).toContain("Mussarela");
    expect(entrada?.observacoes).toEqual(["bem assada"]);
    expect(entrada?.status).toBe("pendente");
  });

  it("atualizarStatusItem muda o status e some da fila quando entregue", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const produto = db.prepare("SELECT id FROM produtos WHERE nome = 'Coca-Cola Lata 350ml'").get() as {
      id: number;
    };
    const item = adicionarItemProduto(db, {
      comandaId: comanda.id,
      produtoId: produto.id,
      tamanhoId: idDoTamanho(db, "unico"),
      criadoPorUsuarioId: usuarioId,
    });

    atualizarStatusItem(db, item.id, "em_preparo");
    expect(listarItensParaKds(db).find((i) => i.itemId === item.id)?.status).toBe("em_preparo");

    atualizarStatusItem(db, item.id, "pronto");
    expect(listarItensParaKds(db).find((i) => i.itemId === item.id)?.status).toBe("pronto");

    atualizarStatusItem(db, item.id, "entregue");
    expect(listarItensParaKds(db).find((i) => i.itemId === item.id)).toBeUndefined();
  });

  it("pizza pendente ganha estimativa de tempo pela fila do forno; produto não passa pelo forno", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const pizza = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });
    const produto = db.prepare("SELECT id FROM produtos WHERE nome = 'Coca-Cola Lata 350ml'").get() as {
      id: number;
    };
    const bebida = adicionarItemProduto(db, {
      comandaId: comanda.id,
      produtoId: produto.id,
      tamanhoId: idDoTamanho(db, "unico"),
      criadoPorUsuarioId: usuarioId,
    });

    const fila = listarItensParaKds(db);
    expect(fila.find((i) => i.itemId === pizza.id)?.minutosEstimados).toBeGreaterThan(0);
    expect(fila.find((i) => i.itemId === bebida.id)?.minutosEstimados).toBeNull();
  });

  it("pizza já pronta não carrega mais estimativa (já saiu do forno)", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const pizza = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });
    atualizarStatusItem(db, pizza.id, "em_preparo");
    atualizarStatusItem(db, pizza.id, "pronto");

    expect(listarItensParaKds(db).find((i) => i.itemId === pizza.id)?.minutosEstimados).toBeNull();
  });

  it("duas pizzas do mesmo tamanho lançadas juntas ganham a mesma sugestão de fornada", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const pizza1 = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });
    const pizza2 = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Calabresa")],
      criadoPorUsuarioId: usuarioId,
    });

    const fila = listarItensParaKds(db);
    const fornada1 = fila.find((i) => i.itemId === pizza1.id)?.fornadaId;
    const fornada2 = fila.find((i) => i.itemId === pizza2.id)?.fornadaId;
    expect(fornada1).not.toBeNull();
    expect(fornada1).toBe(fornada2);
  });

  it("pizza sozinha na fila não tem sugestão de fornada (não há com quem agrupar)", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const pizza = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });

    expect(listarItensParaKds(db).find((i) => i.itemId === pizza.id)?.fornadaId).toBeNull();
  });

  it("marca item como NÃO IMPRESSO na TV quando a via da cozinha esgota as tentativas (seção 6, item 12)", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const pizza = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });

    expect(listarItensParaKds(db).find((i) => i.itemId === pizza.id)?.impressaoFalhou).toBe(false);

    const impressoraId = salvarImpressora(db, {
      destino: "cozinha",
      nome: "Cozinha",
      tipoConexao: "rede",
      host: "127.0.0.1",
      porta: 9100,
    }).id;
    const jobId = enfileirarImpressao(db, {
      impressoraId,
      comandaId: comanda.id,
      tipo: "cozinha",
      conteudo: Buffer.from("x"),
    });
    marcarFalhou(db, jobId, "falha 1");
    marcarFalhou(db, jobId, "falha 2");
    marcarFalhou(db, jobId, "falha 3");

    expect(listarItensParaKds(db).find((i) => i.itemId === pizza.id)?.impressaoFalhou).toBe(true);
  });

  it("rejeita mudar status de item cancelado", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const item = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });
    db.prepare("UPDATE comanda_itens SET cancelado_em = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?").run(
      item.id,
    );

    expect(() => atualizarStatusItem(db, item.id, "em_preparo")).toThrow();
  });
});

describe("listarComandasProntas", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  it("não lista comanda com item ainda pendente", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });

    expect(listarComandasProntas(db)).toEqual([]);
  });

  it("lista comanda quando todo item ativo está pronto", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const item = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });
    atualizarStatusItem(db, item.id, "pronto");

    const prontas = listarComandasProntas(db);
    expect(prontas).toEqual([{ comandaId: comanda.id, tipo: "balcao", mesaId: null }]);
  });

  it("ignora item cancelado ao decidir se a comanda está pronta", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const item1 = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });
    const item2 = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Calabresa")],
      criadoPorUsuarioId: usuarioId,
    });
    atualizarStatusItem(db, item1.id, "pronto");
    db.prepare("UPDATE comanda_itens SET cancelado_em = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?").run(
      item2.id,
    );

    expect(listarComandasProntas(db)).toEqual([{ comandaId: comanda.id, tipo: "balcao", mesaId: null }]);
  });

  it("comanda já totalmente entregue não aparece mais (nada 'pronto' esperando)", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const item = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });
    atualizarStatusItem(db, item.id, "pronto");
    atualizarStatusItem(db, item.id, "entregue");

    expect(listarComandasProntas(db)).toEqual([]);
  });
});
