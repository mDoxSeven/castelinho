import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./database";
import { abrirComanda, adicionarItemProduto } from "./repositories/comandas";
import { criarProduto } from "./repositories/cardapio";
import {
  ajustarEstoque,
  listarMovimentosEstoque,
  relatorioBebidasEstoque,
} from "./repositories/estoque";
import {
  excluirLancamentoFuncionario,
  listarLancamentosFuncionarios,
  registrarLancamentoFuncionario,
  resumoFinanceiro,
} from "./repositories/financeiro";
import type { SqliteDatabase } from "./index";

function hojeIso(): string {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
}

describe("bebidas vinculadas ao estoque", () => {
  let db: SqliteDatabase;
  let usuarioId: number;
  let produtoId: number;
  let insumoId: number;
  let tamanhoId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = (db.prepare("SELECT id FROM usuarios WHERE nome = 'Admin Castelinho'").get() as { id: number }).id;
    produtoId = (db.prepare("SELECT id FROM produtos WHERE nome = 'Coca-Cola Lata 350ml'").get() as { id: number }).id;
    insumoId = (db.prepare("SELECT id FROM insumos WHERE produto_id = ?").get(produtoId) as { id: number }).id;
    tamanhoId = (db.prepare("SELECT tamanho_id FROM produto_preco WHERE produto_id = ? LIMIT 1").get(produtoId) as { tamanho_id: number }).tamanho_id;
  });

  it("cria vínculo automático e ficha de uma unidade", () => {
    const insumo = db.prepare("SELECT categoria, unidade FROM insumos WHERE id = ?").get(insumoId);
    const ficha = db.prepare("SELECT quantidade FROM ficha_tecnica WHERE entidade_tipo = 'produto' AND entidade_id = ?").get(produtoId);
    expect(insumo).toMatchObject({ categoria: "bebida", unidade: "un" });
    expect(ficha).toMatchObject({ quantidade: 1 });
  });

  it("vincula automaticamente uma bebida nova cadastrada no cardápio", () => {
    const categoriaId = (db.prepare("SELECT id FROM categorias WHERE nome = 'Bebidas'").get() as { id: number }).id;
    const novaBebidaId = criarProduto(db, { categoriaId, nome: "Tônica 350ml" }, usuarioId);
    const novoInsumo = db.prepare("SELECT id, categoria FROM insumos WHERE produto_id = ?").get(novaBebidaId) as {
      id: number; categoria: string;
    };
    expect(novoInsumo.categoria).toBe("bebida");
    expect(db.prepare(
      "SELECT quantidade FROM ficha_tecnica WHERE entidade_tipo = 'produto' AND entidade_id = ? AND insumo_id = ?",
    ).get(novaBebidaId, novoInsumo.id)).toMatchObject({ quantidade: 1 });
  });

  it("entrada calcula custo médio e venda baixa automaticamente", () => {
    ajustarEstoque(db, { insumoId, tipo: "compra", quantidade: 10, custoTotalCentavos: 3000 }, usuarioId);
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    adicionarItemProduto(db, { comandaId: comanda.id, produtoId, tamanhoId, quantidade: 2, criadoPorUsuarioId: usuarioId });

    const bebida = relatorioBebidasEstoque(db).find((item) => item.insumoId === insumoId)!;
    expect(bebida).toMatchObject({ estoqueAtual: 8, entradas: 10, saidas: 2, custoMedioUnitarioCentavos: 300 });
    expect(bebida.ultimaEntradaIso).not.toBeNull();

    const movimentos = listarMovimentosEstoque(db, { categoria: "bebida" }).filter((m) => m.insumoId === insumoId);
    expect(movimentos[0]).toMatchObject({ tipo: "venda", quantidade: -2, custoTotalCentavos: 600 });
    expect(movimentos[0]?.dataIso).toBeTruthy();
  });
});

describe("resultado financeiro e funcionários", () => {
  let db: SqliteDatabase;
  let usuarioId: number;
  const data = hojeIso();

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = (db.prepare("SELECT id FROM usuarios WHERE nome = 'Admin Castelinho'").get() as { id: number }).id;
  });

  it("calcula vendas, CMV, pagamentos, descontos, lucro e média por comanda", () => {
    const produtoId = (db.prepare("SELECT id FROM produtos WHERE nome = 'Coca-Cola Lata 350ml'").get() as { id: number }).id;
    const insumoId = (db.prepare("SELECT id FROM insumos WHERE produto_id = ?").get(produtoId) as { id: number }).id;
    const tamanhoId = (db.prepare("SELECT tamanho_id FROM produto_preco WHERE produto_id = ? LIMIT 1").get(produtoId) as { tamanho_id: number }).tamanho_id;
    ajustarEstoque(db, { insumoId, tipo: "compra", quantidade: 10, custoTotalCentavos: 3000 }, usuarioId);
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    adicionarItemProduto(db, { comandaId: comanda.id, produtoId, tamanhoId, quantidade: 2, criadoPorUsuarioId: usuarioId });

    const dataHora = `${data}T15:00:00.000Z`;
    db.prepare("UPDATE comandas SET status = 'fechada', fechada_em = ? WHERE id = ?").run(dataHora, comanda.id);
    const caixaId = Number(db.prepare(
      "INSERT INTO caixa_sessoes (usuario_abertura_id, valor_abertura_centavos) VALUES (?, 0)",
    ).run(usuarioId).lastInsertRowid);
    db.prepare(
      `INSERT INTO pagamentos (comanda_id, caixa_sessao_id, forma, valor_centavos, usuario_id, created_at)
       VALUES (?, ?, 'dinheiro', 1200, ?, ?)`,
    ).run(comanda.id, caixaId, usuarioId, dataHora);

    registrarLancamentoFuncionario(db, { funcionarioNome: "João", tipo: "pagamento", valorCentavos: 200, dataCompetencia: data }, usuarioId);
    registrarLancamentoFuncionario(db, { funcionarioNome: "João", tipo: "desconto", valorCentavos: 50, dataCompetencia: data }, usuarioId);

    expect(resumoFinanceiro(db, data, data)).toMatchObject({
      vendasCentavos: 1200,
      custoMercadoriasVendidasCentavos: 600,
      custoFuncionariosLiquidoCentavos: 150,
      custosTotaisCentavos: 750,
      lucroBrutoCentavos: 600,
      lucroLiquidoCentavos: 450,
      comandas: 1,
      lucroMedioPorComandaCentavos: 450,
      margemLiquidaPercentual: 37.5,
    });
  });

  it("lista e permite corrigir um lançamento de funcionário", () => {
    const lancamento = registrarLancamentoFuncionario(
      db,
      { funcionarioNome: "Maria", tipo: "pagamento", valorCentavos: 10000, dataCompetencia: data, descricao: "Adiantamento" },
      usuarioId,
    );
    expect(listarLancamentosFuncionarios(db, data, data)).toHaveLength(1);
    excluirLancamentoFuncionario(db, lancamento.id, usuarioId);
    expect(listarLancamentosFuncionarios(db, data, data)).toEqual([]);
  });
});
