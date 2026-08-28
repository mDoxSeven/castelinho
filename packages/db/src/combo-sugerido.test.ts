import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./database";
import { abrirComanda, adicionarItemPizza, adicionarItemProduto } from "./repositories/comandas";
import { sugerirCombosDoCardapio } from "./repositories/comboSugerido";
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

describe("sugerirCombosDoCardapio (seção 6, item 10)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  function abrirComandaComPizzaECoca(): void {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });
    adicionarItemProduto(db, {
      comandaId: comanda.id,
      produtoId: idDaCoca(db),
      tamanhoId: idDoTamanho(db, "unico"),
      criadoPorUsuarioId: usuarioId,
    });
  }

  it("sem histórico nenhum, não sugere combo", () => {
    expect(sugerirCombosDoCardapio(db)).toEqual([]);
  });

  it("sem ocorrências suficientes, não sugere", () => {
    for (let i = 0; i < 4; i++) abrirComandaComPizzaECoca();
    expect(sugerirCombosDoCardapio(db)).toEqual([]);
  });

  it("com ocorrências suficientes, sugere o par com preço somado e desconto de bundle", () => {
    for (let i = 0; i < 5; i++) abrirComandaComPizzaECoca();

    const sugestoes = sugerirCombosDoCardapio(db);
    expect(sugestoes).toHaveLength(1);
    const [sugestao] = sugestoes;
    expect(sugestao.vezes).toBe(5);
    expect([sugestao.descricaoA, sugestao.descricaoB].sort()).toEqual(
      ["Coca-Cola Lata 350ml", "Pizza (qualquer sabor)"].sort(),
    );
    expect(sugestao.precoComboSugeridoCentavos).toBeLessThan(sugestao.precoAvulsoSomadoCentavos);
    expect(sugestao.economiaClienteCentavos).toBe(
      sugestao.precoAvulsoSomadoCentavos - sugestao.precoComboSugeridoCentavos,
    );
  });

  it("ignora item cancelado ao contar a co-ocorrência", () => {
    for (let i = 0; i < 5; i++) {
      const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
      adicionarItemPizza(db, {
        comandaId: comanda.id,
        tamanhoId: idDoTamanho(db, "media"),
        saborIds: [idDoSabor(db, "Mussarela")],
        criadoPorUsuarioId: usuarioId,
      });
      // Coca lançada e cancelada — não deveria contar como "saiu junto".
      const coca = adicionarItemProduto(db, {
        comandaId: comanda.id,
        produtoId: idDaCoca(db),
        tamanhoId: idDoTamanho(db, "unico"),
        criadoPorUsuarioId: usuarioId,
      });
      db.prepare(
        "UPDATE comanda_itens SET cancelado_em = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
      ).run(coca.id);
    }

    expect(sugerirCombosDoCardapio(db)).toEqual([]);
  });
});
