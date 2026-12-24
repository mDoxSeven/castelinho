import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./database";
import { abrirComanda, adicionarItemPizza, adicionarItemProduto, cancelarItem, listarAlertasOperacionais } from "./repositories/comandas";
import {
  ajustarEstoque,
  atualizarInsumo,
  buscarFichaTecnica,
  criarInsumo,
  excluirInsumo,
  listarAlertasEstoque,
  listarInsumos,
  salvarFichaTecnica,
  statusDosInsumos,
} from "./repositories/estoque";
import type { SqliteDatabase } from "./index";

function idDoAdministrador(db: SqliteDatabase): number {
  return (db.prepare("SELECT id FROM usuarios WHERE nome = 'Admin Castelinho'").get() as { id: number }).id;
}

function idDoSabor(db: SqliteDatabase, nome: string): number {
  return (db.prepare("SELECT id FROM sabores WHERE nome = ?").get(nome) as { id: number }).id;
}

function idDoProduto(db: SqliteDatabase, nome: string): number {
  return (db.prepare("SELECT id FROM produtos WHERE nome = ?").get(nome) as { id: number }).id;
}

function idDoTamanho(db: SqliteDatabase, codigo: string): number {
  return (db.prepare("SELECT id FROM tamanhos WHERE codigo = ?").get(codigo) as { id: number }).id;
}

function estoqueAtual(db: SqliteDatabase, insumoId: number): number {
  return (db.prepare("SELECT estoque_atual FROM insumos WHERE id = ?").get(insumoId) as { estoque_atual: number })
    .estoque_atual;
}

describe("CRUD de insumos (seção 5.7)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  it("cria insumo com estoque inicial e mínimo", () => {
    const id = criarInsumo(db, { nome: "Mussarela", unidade: "kg", estoqueMinimo: 2, estoqueInicial: 10 }, usuarioId);
    const insumos = listarInsumos(db);
    expect(insumos.find((i) => i.id === id)).toMatchObject({ nome: "Mussarela", unidade: "kg", estoqueAtual: 10, estoqueMinimo: 2 });
  });

  it("sem estoque inicial informado, começa em zero", () => {
    const id = criarInsumo(db, { nome: "Farinha", unidade: "kg", estoqueMinimo: 5 }, usuarioId);
    expect(estoqueAtual(db, id)).toBe(0);
  });

  it("rejeita nome vazio, mínimo negativo e estoque inicial negativo", () => {
    expect(() => criarInsumo(db, { nome: "  ", unidade: "kg", estoqueMinimo: 0 }, usuarioId)).toThrow();
    expect(() => criarInsumo(db, { nome: "X", unidade: "kg", estoqueMinimo: -1 }, usuarioId)).toThrow();
    expect(() => criarInsumo(db, { nome: "X", unidade: "kg", estoqueMinimo: 0, estoqueInicial: -1 }, usuarioId)).toThrow();
  });

  it("atualiza nome/unidade/mínimo sem mexer no estoque atual", () => {
    const id = criarInsumo(db, { nome: "Molho", unidade: "l", estoqueMinimo: 1, estoqueInicial: 5 }, usuarioId);
    atualizarInsumo(db, id, { nome: "Molho de tomate", estoqueMinimo: 2 }, usuarioId);
    const insumo = listarInsumos(db).find((i) => i.id === id);
    expect(insumo).toMatchObject({ nome: "Molho de tomate", estoqueMinimo: 2, estoqueAtual: 5 });
  });

  it("exclui insumo (soft delete) e ele some da listagem", () => {
    const id = criarInsumo(db, { nome: "Orégano", unidade: "g", estoqueMinimo: 100 }, usuarioId);
    excluirInsumo(db, id, usuarioId);
    expect(listarInsumos(db).find((i) => i.id === id)).toBeUndefined();
  });

  it("registra auditoria de criação", () => {
    criarInsumo(db, { nome: "Presunto", unidade: "kg", estoqueMinimo: 1 }, usuarioId);
    const auditoria = db.prepare("SELECT * FROM auditoria WHERE acao = 'criar_insumo' ORDER BY id DESC LIMIT 1").get() as {
      usuario_id: number;
    };
    expect(auditoria.usuario_id).toBe(usuarioId);
  });
});

describe("ajustarEstoque (seção 5.7)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;
  let insumoId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
    insumoId = criarInsumo(db, { nome: "Mussarela", unidade: "kg", estoqueMinimo: 2, estoqueInicial: 10 }, usuarioId);
  });

  it("compra soma ao estoque atual", () => {
    ajustarEstoque(db, { insumoId, quantidade: 5, tipo: "compra", observacao: "reposição" }, usuarioId);
    expect(estoqueAtual(db, insumoId)).toBe(15);
  });

  it("ajuste aceita quantidade negativa (perda/quebra)", () => {
    ajustarEstoque(db, { insumoId, quantidade: -3, tipo: "ajuste", observacao: "quebra" }, usuarioId);
    expect(estoqueAtual(db, insumoId)).toBe(7);
  });

  it("rejeita compra com quantidade zero ou negativa", () => {
    expect(() => ajustarEstoque(db, { insumoId, quantidade: 0, tipo: "compra" }, usuarioId)).toThrow();
    expect(() => ajustarEstoque(db, { insumoId, quantidade: -1, tipo: "compra" }, usuarioId)).toThrow();
  });

  it("rejeita ajuste com quantidade zero", () => {
    expect(() => ajustarEstoque(db, { insumoId, quantidade: 0, tipo: "ajuste" }, usuarioId)).toThrow();
  });

  it("grava o movimento com o saldo resultante", () => {
    ajustarEstoque(db, { insumoId, quantidade: 5, tipo: "compra" }, usuarioId);
    const movimento = db.prepare("SELECT * FROM movimento_estoque ORDER BY id DESC LIMIT 1").get() as {
      tipo: string;
      quantidade: number;
      saldo_apos: number;
    };
    expect(movimento).toMatchObject({ tipo: "compra", quantidade: 5, saldo_apos: 15 });
  });
});

describe("ficha técnica (seção 5.7)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;
  let mussarelaId: number;
  let molhoId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
    mussarelaId = criarInsumo(db, { nome: "Queijo mussarela", unidade: "g", estoqueMinimo: 500 }, usuarioId);
    molhoId = criarInsumo(db, { nome: "Molho de tomate", unidade: "ml", estoqueMinimo: 200 }, usuarioId);
  });

  it("sem ficha técnica cadastrada, devolve lista vazia", () => {
    expect(buscarFichaTecnica(db, "sabor", 1)).toEqual([]);
  });

  it("salva e busca a ficha técnica de uma entidade", () => {
    const saborId = idDoSabor(db, "Mussarela");
    salvarFichaTecnica(
      db,
      {
        entidadeTipo: "sabor",
        entidadeId: saborId,
        itens: [
          { insumoId: mussarelaId, quantidade: 200 },
          { insumoId: molhoId, quantidade: 80 },
        ],
      },
      usuarioId,
    );

    const ficha = buscarFichaTecnica(db, "sabor", saborId);
    expect(ficha).toHaveLength(2);
    expect(ficha.find((i) => i.insumoId === mussarelaId)).toMatchObject({ insumoNome: "Queijo mussarela", unidade: "g", quantidade: 200 });
  });

  it("salvar de novo substitui a ficha técnica anterior por completo", () => {
    const saborId = idDoSabor(db, "Mussarela");
    salvarFichaTecnica(db, { entidadeTipo: "sabor", entidadeId: saborId, itens: [{ insumoId: mussarelaId, quantidade: 200 }] }, usuarioId);
    salvarFichaTecnica(db, { entidadeTipo: "sabor", entidadeId: saborId, itens: [{ insumoId: molhoId, quantidade: 50 }] }, usuarioId);

    const ficha = buscarFichaTecnica(db, "sabor", saborId);
    expect(ficha).toHaveLength(1);
    expect(ficha[0]).toMatchObject({ insumoId: molhoId, quantidade: 50 });
  });

  it("rejeita quantidade zero ou negativa", () => {
    expect(() =>
      salvarFichaTecnica(db, { entidadeTipo: "sabor", entidadeId: 1, itens: [{ insumoId: mussarelaId, quantidade: 0 }] }, usuarioId),
    ).toThrow();
  });
});

describe("baixa automática de estoque ao vender (seção 5.7)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;
  let mussarelaId: number;
  let molhoId: number;
  let latinhaId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
    mussarelaId = criarInsumo(db, { nome: "Queijo mussarela", unidade: "g", estoqueMinimo: 200, estoqueInicial: 5000 }, usuarioId);
    molhoId = criarInsumo(db, { nome: "Molho de tomate", unidade: "ml", estoqueMinimo: 100, estoqueInicial: 3000 }, usuarioId);
    latinhaId = criarInsumo(db, { nome: "Lata 350ml", unidade: "un", estoqueMinimo: 5, estoqueInicial: 100 }, usuarioId);

    salvarFichaTecnica(
      db,
      { entidadeTipo: "sabor", entidadeId: idDoSabor(db, "Mussarela"), itens: [{ insumoId: mussarelaId, quantidade: 200 }, { insumoId: molhoId, quantidade: 80 }] },
      usuarioId,
    );
    salvarFichaTecnica(
      db,
      { entidadeTipo: "sabor", entidadeId: idDoSabor(db, "Calabresa"), itens: [{ insumoId: mussarelaId, quantidade: 150 }] },
      usuarioId,
    );
    salvarFichaTecnica(
      db,
      { entidadeTipo: "produto", entidadeId: idDoProduto(db, "Coca-Cola Lata 350ml"), itens: [{ insumoId: latinhaId, quantidade: 1 }] },
      usuarioId,
    );
  });

  it("pizza inteira de um sabor baixa 100% da ficha técnica dele", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });

    expect(estoqueAtual(db, mussarelaId)).toBe(5000 - 200);
    expect(estoqueAtual(db, molhoId)).toBe(3000 - 80);
  });

  it("pizza meio a meio baixa metade da ficha técnica de cada sabor", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela"), idDoSabor(db, "Calabresa")],
      criadoPorUsuarioId: usuarioId,
    });

    // Mussarela: metade de 200 = 100. Calabresa: metade de 150 = 75. Total = 175.
    expect(estoqueAtual(db, mussarelaId)).toBe(5000 - 175);
    expect(estoqueAtual(db, molhoId)).toBe(3000 - 40);
  });

  it("produto vendido em quantidade > 1 multiplica o consumo", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    adicionarItemProduto(db, {
      comandaId: comanda.id,
      produtoId: idDoProduto(db, "Coca-Cola Lata 350ml"),
      tamanhoId: idDoTamanho(db, "unico"),
      quantidade: 3,
      criadoPorUsuarioId: usuarioId,
    });

    expect(estoqueAtual(db, latinhaId)).toBe(100 - 3);
  });

  it("item sem ficha técnica cadastrada não baixa nada (não quebra o lançamento)", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    expect(() =>
      adicionarItemPizza(db, {
        comandaId: comanda.id,
        tamanhoId: idDoTamanho(db, "media"),
        saborIds: [idDoSabor(db, "Portuguesa")],
        criadoPorUsuarioId: usuarioId,
      }),
    ).not.toThrow();
    expect(estoqueAtual(db, mussarelaId)).toBe(5000);
  });

  it("cancelar o item estorna exatamente o que a venda baixou", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const item = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });
    expect(estoqueAtual(db, mussarelaId)).toBe(5000 - 200);

    salvarFichaTecnica(db, {
      entidadeTipo: "sabor",
      entidadeId: idDoSabor(db, "Mussarela"),
      itens: [{ insumoId: mussarelaId, quantidade: 250 }],
    }, usuarioId);
    cancelarItem(db, item.id, "cliente desistiu", usuarioId);
    expect(estoqueAtual(db, mussarelaId)).toBe(5000);
    expect(estoqueAtual(db, molhoId)).toBe(3000);

    const movimentos = db.prepare("SELECT tipo FROM movimento_estoque WHERE insumo_id = ? ORDER BY id").all(mussarelaId) as Array<{
      tipo: string;
    }>;
    // O estoque inicial agora também é uma entrada datada no histórico.
    expect(movimentos.map((m) => m.tipo)).toEqual(["compra", "venda", "estorno"]);
  });

  it("não deixa cancelar o mesmo item duas vezes (evitaria estornar em dobro)", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const item = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });
    cancelarItem(db, item.id, "motivo 1", usuarioId);
    expect(() => cancelarItem(db, item.id, "motivo 2", usuarioId)).toThrow();
    expect(estoqueAtual(db, mussarelaId)).toBe(5000);
  });
});

describe("statusDosInsumos e alertas de estoque (seção 5.7)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  it("estoque acima do mínimo e sem consumo recente fica ok", () => {
    criarInsumo(db, { nome: "Farinha", unidade: "kg", estoqueMinimo: 5, estoqueInicial: 50 }, usuarioId);
    const status = statusDosInsumos(db);
    expect(status.find((i) => i.nome === "Farinha")?.nivel).toBe("ok");
    expect(listarAlertasEstoque(db)).toEqual([]);
  });

  it("estoque abaixo do mínimo cadastrado vira baixo", () => {
    const id = criarInsumo(db, { nome: "Farinha", unidade: "kg", estoqueMinimo: 10, estoqueInicial: 8 }, usuarioId);
    const status = statusDosInsumos(db);
    expect(status.find((i) => i.id === id)?.nivel).toBe("baixo");
    expect(listarAlertasEstoque(db)).toHaveLength(1);
  });

  it("estoque zerado é sempre crítico", () => {
    const id = criarInsumo(db, { nome: "Farinha", unidade: "kg", estoqueMinimo: 10, estoqueInicial: 0 }, usuarioId);
    expect(statusDosInsumos(db).find((i) => i.id === id)?.nivel).toBe("critico");
  });

  it("ritmo de venda de hoje projeta esgotamento e sobe o alerta mesmo acima do mínimo", () => {
    const id = criarInsumo(db, { nome: "Queijo mussarela", unidade: "g", estoqueMinimo: 50, estoqueInicial: 1000 }, usuarioId);
    salvarFichaTecnica(db, { entidadeTipo: "sabor", entidadeId: idDoSabor(db, "Mussarela"), itens: [{ insumoId: id, quantidade: 900 }] }, usuarioId);

    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });
    // Sobrou 100g, consumindo 900g na última hora → esgota em bem menos de 2h.
    expect(estoqueAtual(db, id)).toBe(100);
    expect(statusDosInsumos(db, 1).find((i) => i.id === id)?.nivel).toBe("critico");
  });

  it("listarAlertasOperacionais inclui os insumos com alerta", () => {
    criarInsumo(db, { nome: "Farinha", unidade: "kg", estoqueMinimo: 10, estoqueInicial: 3 }, usuarioId);
    const alertas = listarAlertasOperacionais(db);
    expect(alertas.estoqueBaixo).toHaveLength(1);
    expect(alertas.estoqueBaixo[0]).toMatchObject({ insumoNome: "Farinha", nivel: "baixo" });
  });
});
