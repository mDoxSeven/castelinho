import { beforeEach, describe, expect, it } from "vitest";
import type { FormaPagamento } from "@castelinho/shared";
import { openDatabase } from "./database";
import { abrirComanda, adicionarItemProduto, fecharComanda } from "./repositories/comandas";
import {
  abrirCaixa,
  buscarCaixaAberta,
  calcularResumoVendasCaixa,
  calcularValorEsperadoCaixa,
  fecharCaixa,
  listarMovimentosCaixa,
  registrarMovimentoCaixa,
} from "./repositories/caixa";
import type { SqliteDatabase } from "./index";

function idDoAdministrador(db: SqliteDatabase): number {
  const row = db.prepare("SELECT id FROM usuarios WHERE nome = 'Admin Castelinho'").get() as {
    id: number;
  };
  return row.id;
}

/** Insere um pagamento em dinheiro direto na tabela, sem passar por fecharComanda — foco aqui é só o repositório de caixa. */
function inserirPagamentoDinheiro(
  db: SqliteDatabase,
  comandaId: number,
  caixaSessaoId: number,
  valorCentavos: number,
  usuarioId: number,
): void {
  db.prepare(
    `INSERT INTO pagamentos (comanda_id, caixa_sessao_id, forma, valor_centavos, usuario_id)
     VALUES (?, ?, 'dinheiro', ?, ?)`,
  ).run(comandaId, caixaSessaoId, valorCentavos, usuarioId);
}

function inserirPagamento(
  db: SqliteDatabase,
  comandaId: number,
  caixaSessaoId: number,
  forma: FormaPagamento,
  valorCentavos: number,
  usuarioId: number,
): void {
  db.prepare(
    `INSERT INTO pagamentos (comanda_id, caixa_sessao_id, forma, valor_centavos, usuario_id)
     VALUES (?, ?, ?, ?, ?)`,
  ).run(comandaId, caixaSessaoId, forma, valorCentavos, usuarioId);
}

describe("caixa", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  it("abre caixa com valor inicial e impede abrir um segundo simultâneo", () => {
    const sessao = abrirCaixa(db, 10000, usuarioId);
    expect(sessao.status).toBe("aberta");
    expect(sessao.valorAberturaCentavos).toBe(10000);
    expect(buscarCaixaAberta(db)?.id).toBe(sessao.id);

    expect(() => abrirCaixa(db, 5000, usuarioId)).toThrow(/já existe um caixa aberto/i);
  });

  it("rejeita valor de abertura negativo", () => {
    expect(() => abrirCaixa(db, -1, usuarioId)).toThrow();
  });

  it("sangria e suprimento exigem caixa aberto, valor positivo e motivo", () => {
    expect(() =>
      registrarMovimentoCaixa(db, 1, { tipo: "sangria", valorCentavos: 1000, motivo: "teste" }, usuarioId),
    ).toThrow(/caixa não está aberto/i);

    const sessao = abrirCaixa(db, 10000, usuarioId);

    expect(() =>
      registrarMovimentoCaixa(db, sessao.id, { tipo: "sangria", valorCentavos: 0, motivo: "teste" }, usuarioId),
    ).toThrow(/maior que zero/i);
    expect(() =>
      registrarMovimentoCaixa(db, sessao.id, { tipo: "sangria", valorCentavos: 1000, motivo: "  " }, usuarioId),
    ).toThrow(/motivo/i);

    const sangria = registrarMovimentoCaixa(
      db,
      sessao.id,
      { tipo: "sangria", valorCentavos: 3000, motivo: "Retirada pro cofre" },
      usuarioId,
    );
    expect(sangria.tipo).toBe("sangria");
    expect(sangria.valorCentavos).toBe(3000);

    const suprimento = registrarMovimentoCaixa(
      db,
      sessao.id,
      { tipo: "suprimento", valorCentavos: 2000, motivo: "Troco extra" },
      usuarioId,
    );
    expect(suprimento.tipo).toBe("suprimento");

    const movimentos = listarMovimentosCaixa(db, sessao.id);
    expect(movimentos.map((m) => m.tipo)).toEqual(["sangria", "suprimento"]);
  });

  it("calcula valor esperado: abertura + dinheiro recebido + suprimentos - sangrias", () => {
    const sessao = abrirCaixa(db, 10000, usuarioId);
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });

    inserirPagamentoDinheiro(db, comanda.id, sessao.id, 5000, usuarioId);
    inserirPagamentoDinheiro(db, comanda.id, sessao.id, 2500, usuarioId);
    registrarMovimentoCaixa(db, sessao.id, { tipo: "suprimento", valorCentavos: 1000, motivo: "Troco" }, usuarioId);
    registrarMovimentoCaixa(db, sessao.id, { tipo: "sangria", valorCentavos: 4000, motivo: "Cofre" }, usuarioId);

    // 10000 + 5000 + 2500 + 1000 - 4000 = 14500
    expect(calcularValorEsperadoCaixa(db, sessao.id)).toBe(14500);
  });

  it("fecha caixa registrando a diferença entre o informado e o esperado (conferência cega)", () => {
    const sessao = abrirCaixa(db, 10000, usuarioId);
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    inserirPagamentoDinheiro(db, comanda.id, sessao.id, 5000, usuarioId);
    // esperado = 15000

    const fechada = fecharCaixa(db, sessao.id, 14800, usuarioId);
    expect(fechada.status).toBe("fechada");
    expect(fechada.valorFechamentoEsperadoCentavos).toBe(15000);
    expect(fechada.valorFechamentoInformadoCentavos).toBe(14800);
    expect(fechada.diferencaCentavos).toBe(-200);
    expect(buscarCaixaAberta(db)).toBeNull();

    expect(() => fecharCaixa(db, sessao.id, 14800, usuarioId)).toThrow(/caixa não está aberto/i);
  });

  it("calcula o resumo de vendas: total por forma de pagamento e nº de comandas distintas", () => {
    const sessao = abrirCaixa(db, 10000, usuarioId);
    const comandaA = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const comandaB = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });

    // comandaA paga metade em dinheiro, metade em pix; comandaB paga tudo em crédito.
    inserirPagamento(db, comandaA.id, sessao.id, "dinheiro", 3000, usuarioId);
    inserirPagamento(db, comandaA.id, sessao.id, "pix", 3000, usuarioId);
    inserirPagamento(db, comandaB.id, sessao.id, "credito", 5000, usuarioId);

    const resumo = calcularResumoVendasCaixa(db, sessao.id);

    expect(resumo.totalVendidoCentavos).toBe(11000);
    expect(resumo.numeroComandas).toBe(2);
    expect(resumo.totalPorForma).toEqual([
      { forma: "credito", totalCentavos: 5000 },
      { forma: "dinheiro", totalCentavos: 3000 },
      { forma: "pix", totalCentavos: 3000 },
    ]);
  });

  it("resumo de vendas fica zerado quando a sessão não teve nenhum pagamento", () => {
    const sessao = abrirCaixa(db, 10000, usuarioId);
    const resumo = calcularResumoVendasCaixa(db, sessao.id);
    expect(resumo.totalVendidoCentavos).toBe(0);
    expect(resumo.numeroComandas).toBe(0);
    expect(resumo.totalPorForma).toEqual([]);
  });
});


describe("fechamento com pagamentos confirmados", () => {
  it("soma parcelas por forma, aplica crédito uma vez e não soma troco nem pedidos apenas previstos", () => {
    const db = openDatabase(":memory:");
    try {
      const usuarioId = idDoAdministrador(db);
      const caixa = abrirCaixa(db, 0, usuarioId);
      const produto = db.prepare("SELECT id FROM produtos WHERE deleted_at IS NULL LIMIT 1").get() as {id: number};
      const tamanho = db.prepare("SELECT id FROM tamanhos WHERE codigo='unico'").get() as {id: number};
      const pedido = abrirComanda(db, {tipo: "balcao", usuarioAberturaId: usuarioId});
      const item = adicionarItemProduto(db, {comandaId: pedido.id, produtoId: produto.id, tamanhoId: tamanho.id, criadoPorUsuarioId: usuarioId});
      db.prepare("UPDATE comanda_itens SET preco_unitario_centavos=85800 WHERE id=?").run(item.id);
      const fechado = fecharComanda(db, {comandaId: pedido.id, pagamentos: [
        {forma: "credito", valorCentavos: 32000},
        {forma: "debito", valorCentavos: 18600},
        {forma: "fiado", valorCentavos: 13000},
        {forma: "dinheiro", valorCentavos: 22200, valorRecebidoCentavos: 25000},
      ]}, usuarioId);
      const previsto = abrirComanda(db, {tipo: "balcao", usuarioAberturaId: usuarioId});
      db.prepare("UPDATE comandas SET pagamento_previsto='dinheiro' WHERE id=?").run(previsto.id);
      const resumo = calcularResumoVendasCaixa(db, caixa.id);
      expect(fechado.totalDevidoCentavos).toBe(87400);
      expect(resumo.totalVendidoCentavos).toBe(87400);
      expect(resumo.totalPorForma).toEqual([
        {forma:"credito", totalCentavos:33600}, {forma:"debito", totalCentavos:18600},
        {forma:"dinheiro", totalCentavos:22200}, {forma:"fiado", totalCentavos:13000},
      ]);
      expect(resumo.numeroComandas).toBe(1);
      expect(calcularValorEsperadoCaixa(db, caixa.id)).toBe(22200);
      expect(() => fecharComanda(db, {comandaId:pedido.id, pagamentos:[{forma:"dinheiro",valorCentavos:85800}]}, usuarioId)).toThrow();
      expect(calcularResumoVendasCaixa(db, caixa.id).totalVendidoCentavos).toBe(87400);
    } finally { db.close(); }
  });
});
