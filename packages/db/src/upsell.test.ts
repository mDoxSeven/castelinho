import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./database";
import { abrirComanda, adicionarItemPizza, adicionarItemProduto } from "./repositories/comandas";
import { sugerirUpsellParaComanda } from "./repositories/upsell";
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

function idDaCoca(db: SqliteDatabase): number {
  return (db.prepare("SELECT id FROM produtos WHERE nome = 'Coca-Cola Lata 350ml'").get() as { id: number }).id;
}

describe("sugerirUpsellParaComanda (seção 6, item 3)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  function abrirComandaComPizzaECoca(comCoca: boolean): number {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });
    if (comCoca) {
      adicionarItemProduto(db, {
        comandaId: comanda.id,
        produtoId: idDaCoca(db),
        tamanhoId: idDoTamanho(db, "unico"),
        criadoPorUsuarioId: usuarioId,
      });
    }
    return comanda.id;
  }

  it("comanda sem pizza não recebe sugestão", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    adicionarItemProduto(db, {
      comandaId: comanda.id,
      produtoId: idDaCoca(db),
      tamanhoId: idDoTamanho(db, "unico"),
      criadoPorUsuarioId: usuarioId,
    });
    expect(sugerirUpsellParaComanda(db, comanda.id)).toBeNull();
  });

  it("sem histórico suficiente, não sugere nada", () => {
    const comandaAtual = abrirComandaComPizzaECoca(false);
    for (let i = 0; i < 3; i++) abrirComandaComPizzaECoca(true);

    expect(sugerirUpsellParaComanda(db, comandaAtual)).toBeNull();
  });

  it("com histórico suficiente, sugere a Coca-Cola pra comanda de pizza sem bebida", () => {
    for (let i = 0; i < 5; i++) abrirComandaComPizzaECoca(true);
    const comandaAtual = abrirComandaComPizzaECoca(false);

    const sugestao = sugerirUpsellParaComanda(db, comandaAtual);
    expect(sugestao).toEqual({ descricao: "Coca-Cola Lata 350ml", taxa: 1, amostras: 5 });
  });

  it("não sugere item que a comanda já tem", () => {
    for (let i = 0; i < 5; i++) abrirComandaComPizzaECoca(true);
    const comandaAtual = abrirComandaComPizzaECoca(true);

    expect(sugerirUpsellParaComanda(db, comandaAtual)).toBeNull();
  });
});
