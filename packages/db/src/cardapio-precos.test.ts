import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./database";
import {
  atualizarPrecoAdicional,
  atualizarPrecoBorda,
  atualizarPrecoProduto,
  atualizarPrecoSabor,
  buscarCardapio,
  criarAdicional,
  criarBorda,
  criarCategoria,
  criarProduto,
  criarSabor,
  criarTamanho,
  definirDisponibilidadeHoje,
  excluirAdicional,
  excluirBorda,
  excluirProduto,
  excluirSabor,
} from "./repositories/cardapio";
import { salvarConfiguracoesPrecificacao, buscarConfiguracoesPrecificacao } from "./repositories/configuracoes";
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

describe("atualizarPrecoSabor", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  it("altera o preço existente e reflete na busca do cardápio", () => {
    const saborId = idDoSabor(db, "Mussarela");
    const tamanhoId = idDoTamanho(db, "grande");

    atualizarPrecoSabor(db, { saborId, tamanhoId, precoCentavos: 5500, usuarioId });

    const cardapio = buscarCardapio(db);
    const sabor = cardapio.categorias.flatMap((c) => c.sabores).find((s) => s.id === saborId);
    expect(sabor?.precos.find((p) => p.tamanhoId === tamanhoId)?.precoCentavos).toBe(5500);
  });

  it("registra auditoria com valor anterior e novo", () => {
    const saborId = idDoSabor(db, "Mussarela");
    const tamanhoId = idDoTamanho(db, "grande");
    atualizarPrecoSabor(db, { saborId, tamanhoId, precoCentavos: 5500, usuarioId });

    const auditoria = db
      .prepare("SELECT * FROM auditoria WHERE entidade = 'sabor_preco' ORDER BY id DESC LIMIT 1")
      .get() as { detalhes: string; usuario_id: number };
    expect(auditoria.usuario_id).toBe(usuarioId);
    expect(JSON.parse(auditoria.detalhes)).toMatchObject({ precoNovoCentavos: 5500 });
  });

  it("rejeita preço negativo", () => {
    const saborId = idDoSabor(db, "Mussarela");
    const tamanhoId = idDoTamanho(db, "grande");
    expect(() => atualizarPrecoSabor(db, { saborId, tamanhoId, precoCentavos: -100, usuarioId })).toThrow();
  });
});

describe("atualizarPrecoProduto / Borda / Adicional", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  it("altera preço de produto", () => {
    const produto = db.prepare("SELECT id FROM produtos WHERE nome = 'Coca-Cola Lata 350ml'").get() as {
      id: number;
    };
    const tamanhoUnico = idDoTamanho(db, "unico");
    atualizarPrecoProduto(db, { produtoId: produto.id, tamanhoId: tamanhoUnico, precoCentavos: 700, usuarioId });

    const cardapio = buscarCardapio(db);
    const encontrado = cardapio.categorias.flatMap((c) => c.produtos).find((p) => p.id === produto.id);
    expect(encontrado?.precos[0]?.precoCentavos).toBe(700);
  });

  it("altera preço de borda existente", () => {
    const borda = db.prepare("SELECT id FROM bordas WHERE nome = 'Catupiry'").get() as { id: number };
    atualizarPrecoBorda(db, borda.id, 1500, usuarioId);
    const atualizado = db.prepare("SELECT preco_centavos FROM bordas WHERE id = ?").get(borda.id) as {
      preco_centavos: number;
    };
    expect(atualizado.preco_centavos).toBe(1500);
  });

  it("rejeita borda inexistente", () => {
    expect(() => atualizarPrecoBorda(db, 999999, 1000, usuarioId)).toThrow();
  });

  it("altera preço de adicional existente", () => {
    const adicional = db.prepare("SELECT id FROM adicionais WHERE nome = 'Bacon extra'").get() as {
      id: number;
    };
    atualizarPrecoAdicional(db, adicional.id, 999, usuarioId);
    const atualizado = db.prepare("SELECT preco_centavos FROM adicionais WHERE id = ?").get(adicional.id) as {
      preco_centavos: number;
    };
    expect(atualizado.preco_centavos).toBe(999);
  });
});

describe("excluir itens do cardápio", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  it("excluir sabor some do cardápio, mas a linha continua no banco (exclusão lógica)", () => {
    const saborId = idDoSabor(db, "Mussarela");
    excluirSabor(db, saborId, usuarioId);

    const cardapio = buscarCardapio(db);
    expect(cardapio.categorias.flatMap((c) => c.sabores).find((s) => s.id === saborId)).toBeUndefined();

    const linha = db.prepare("SELECT deleted_at FROM sabores WHERE id = ?").get(saborId) as {
      deleted_at: string | null;
    };
    expect(linha.deleted_at).not.toBeNull();
  });

  it("excluir sabor já excluído (ou inexistente) rejeita com mensagem clara", () => {
    const saborId = idDoSabor(db, "Mussarela");
    excluirSabor(db, saborId, usuarioId);
    expect(() => excluirSabor(db, saborId, usuarioId)).toThrow();
    expect(() => excluirSabor(db, 999999, usuarioId)).toThrow();
  });

  it("excluir produto some do cardápio", () => {
    const produto = db.prepare("SELECT id FROM produtos WHERE nome = 'Coca-Cola Lata 350ml'").get() as {
      id: number;
    };
    excluirProduto(db, produto.id, usuarioId);
    const cardapio = buscarCardapio(db);
    expect(cardapio.categorias.flatMap((c) => c.produtos).find((p) => p.id === produto.id)).toBeUndefined();
  });

  it("excluir borda some da lista de bordas", () => {
    const borda = db.prepare("SELECT id FROM bordas WHERE nome = 'Catupiry'").get() as { id: number };
    excluirBorda(db, borda.id, usuarioId);
    const cardapio = buscarCardapio(db);
    expect(cardapio.bordas.find((b) => b.id === borda.id)).toBeUndefined();
  });

  it("excluir adicional some da lista de adicionais e registra auditoria", () => {
    const adicional = db.prepare("SELECT id FROM adicionais WHERE nome = 'Bacon extra'").get() as { id: number };
    excluirAdicional(db, adicional.id, usuarioId);

    const cardapio = buscarCardapio(db);
    expect(cardapio.adicionais.find((a) => a.id === adicional.id)).toBeUndefined();

    const auditoria = db
      .prepare("SELECT * FROM auditoria WHERE entidade = 'adicional' AND acao = 'excluir_item_cardapio' ORDER BY id DESC LIMIT 1")
      .get() as { entidade_id: string; usuario_id: number };
    expect(auditoria.usuario_id).toBe(usuarioId);
    expect(auditoria.entidade_id).toBe(String(adicional.id));
  });
});

describe("criar itens do cardápio (seção 5.7)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  function idDaCategoriaPizzaSalgada(): number {
    return (
      db.prepare("SELECT id FROM categorias WHERE tipo = 'pizza_salgada' LIMIT 1").get() as { id: number }
    ).id;
  }

  function idDaCategoriaProduto(): number {
    return (db.prepare("SELECT id FROM categorias WHERE tipo = 'produto' LIMIT 1").get() as { id: number }).id;
  }

  it("cria categoria nova e ela aparece no cardápio", () => {
    const categoriaId = criarCategoria(db, { nome: "Pizzas Veganas", tipo: "pizza_salgada" }, usuarioId);
    const cardapio = buscarCardapio(db);
    expect(cardapio.categorias.find((c) => c.id === categoriaId)?.nome).toBe("Pizzas Veganas");
  });

  it("rejeita categoria com nome vazio", () => {
    expect(() => criarCategoria(db, { nome: "  ", tipo: "produto" }, usuarioId)).toThrow();
  });

  it("cria sabor numa categoria de pizza, sem preço nenhum ainda", () => {
    const saborId = criarSabor(db, { categoriaId: idDaCategoriaPizzaSalgada(), nome: "Rúcula com Nozes" }, usuarioId);
    const cardapio = buscarCardapio(db);
    const sabor = cardapio.categorias.flatMap((c) => c.sabores).find((s) => s.id === saborId);
    expect(sabor?.nome).toBe("Rúcula com Nozes");
    expect(sabor?.precos).toEqual([]);
  });

  it("rejeita sabor numa categoria que não é de pizza", () => {
    expect(() => criarSabor(db, { categoriaId: idDaCategoriaProduto(), nome: "Sabor Errado" }, usuarioId)).toThrow(
      /categoria de pizza/,
    );
  });

  it("cria produto numa categoria do tipo produto", () => {
    const produtoId = criarProduto(db, { categoriaId: idDaCategoriaProduto(), nome: "Suco de Laranja" }, usuarioId);
    const cardapio = buscarCardapio(db);
    expect(cardapio.categorias.flatMap((c) => c.produtos).find((p) => p.id === produtoId)?.nome).toBe(
      "Suco de Laranja",
    );
  });

  it("rejeita produto numa categoria de pizza", () => {
    expect(() =>
      criarProduto(db, { categoriaId: idDaCategoriaPizzaSalgada(), nome: "Produto Errado" }, usuarioId),
    ).toThrow(/categoria do tipo produto/);
  });

  it("rejeita categoria inexistente pra sabor e produto", () => {
    expect(() => criarSabor(db, { categoriaId: 999999, nome: "X" }, usuarioId)).toThrow(/não encontrada/);
    expect(() => criarProduto(db, { categoriaId: 999999, nome: "X" }, usuarioId)).toThrow(/não encontrada/);
  });

  it("cria borda já com preço", () => {
    const bordaId = criarBorda(db, { nome: "Cheddar", precoCentavos: 1200 }, usuarioId);
    const cardapio = buscarCardapio(db);
    expect(cardapio.bordas.find((b) => b.id === bordaId)).toMatchObject({ nome: "Cheddar", precoCentavos: 1200 });
  });

  it("cria adicional já com preço", () => {
    const adicionalId = criarAdicional(db, { nome: "Azeitona extra", precoCentavos: 300 }, usuarioId);
    const cardapio = buscarCardapio(db);
    expect(cardapio.adicionais.find((a) => a.id === adicionalId)).toMatchObject({
      nome: "Azeitona extra",
      precoCentavos: 300,
    });
  });

  it("rejeita borda/adicional com preço negativo", () => {
    expect(() => criarBorda(db, { nome: "X", precoCentavos: -1 }, usuarioId)).toThrow();
    expect(() => criarAdicional(db, { nome: "X", precoCentavos: -1 }, usuarioId)).toThrow();
  });

  it("cria tamanho novo e rejeita código duplicado", () => {
    const tamanhoId = criarTamanho(db, { codigo: "gigante", nome: "Gigante", fatias: 16 }, usuarioId);
    const cardapio = buscarCardapio(db);
    expect(cardapio.tamanhos.find((t) => t.id === tamanhoId)).toMatchObject({ codigo: "gigante", fatias: 16 });

    expect(() => criarTamanho(db, { codigo: "gigante", nome: "Gigante de novo" }, usuarioId)).toThrow(
      /já existe/i,
    );
  });
});

describe("definirDisponibilidadeHoje (seção 5.7)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  it("marca sabor indisponível hoje e ele some do cardápio pro cliente", () => {
    const saborId = idDoSabor(db, "Mussarela");
    definirDisponibilidadeHoje(db, "sabor", saborId, false, usuarioId);

    const cardapio = buscarCardapio(db);
    const sabor = cardapio.categorias.flatMap((c) => c.sabores).find((s) => s.id === saborId);
    expect(sabor?.disponivelHoje).toBe(false);
    // continua existindo (não é exclusão) — só marcado como indisponível.
    expect(sabor?.ativo).toBe(true);
  });

  it("marcar disponível de novo desfaz — volta a aparecer", () => {
    const saborId = idDoSabor(db, "Mussarela");
    definirDisponibilidadeHoje(db, "sabor", saborId, false, usuarioId);
    definirDisponibilidadeHoje(db, "sabor", saborId, true, usuarioId);

    const cardapio = buscarCardapio(db);
    expect(cardapio.categorias.flatMap((c) => c.sabores).find((s) => s.id === saborId)?.disponivelHoje).toBe(true);
  });

  it("funciona igual pra produto", () => {
    const produto = db.prepare("SELECT id FROM produtos WHERE nome = 'Coca-Cola Lata 350ml'").get() as {
      id: number;
    };
    definirDisponibilidadeHoje(db, "produto", produto.id, false, usuarioId);

    const cardapio = buscarCardapio(db);
    expect(
      cardapio.categorias.flatMap((c) => c.produtos).find((p) => p.id === produto.id)?.disponivelHoje,
    ).toBe(false);
  });

  it("rejeita item inexistente ou já excluído", () => {
    expect(() => definirDisponibilidadeHoje(db, "sabor", 999999, false, usuarioId)).toThrow(/não encontrado/);
  });

  it("registra auditoria de quem marcou indisponível", () => {
    const saborId = idDoSabor(db, "Mussarela");
    definirDisponibilidadeHoje(db, "sabor", saborId, false, usuarioId);

    const auditoria = db
      .prepare("SELECT * FROM auditoria WHERE acao = 'marcar_indisponivel_hoje' ORDER BY id DESC LIMIT 1")
      .get() as { usuario_id: number; entidade_id: string };
    expect(auditoria.usuario_id).toBe(usuarioId);
    expect(auditoria.entidade_id).toBe(String(saborId));
  });
});

describe("salvarConfiguracoesPrecificacao", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  it("muda a política e a busca reflete o novo valor", () => {
    expect(buscarConfiguracoesPrecificacao(db).politicaMeioAMeio).toBe("proporcional");

    salvarConfiguracoesPrecificacao(
      db,
      { politicaMeioAMeio: "maior_valor", bordaChargeMode: "por_sabor", taxaServicoPercentual: 12 },
      usuarioId,
    );

    const config = buscarConfiguracoesPrecificacao(db);
    expect(config.politicaMeioAMeio).toBe("maior_valor");
    expect(config.bordaChargeMode).toBe("por_sabor");
    expect(config.taxaServicoPercentual).toBe(12);
  });

  it("rejeita taxa de serviço fora de 0-100", () => {
    expect(() =>
      salvarConfiguracoesPrecificacao(
        db,
        { politicaMeioAMeio: "proporcional", bordaChargeMode: "por_pizza", taxaServicoPercentual: 150 },
        usuarioId,
      ),
    ).toThrow();
  });
});
