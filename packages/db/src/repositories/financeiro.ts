import type Database from "better-sqlite3";
import type {
  LancamentoFuncionario,
  NovoLancamentoFuncionarioInput,
  ResumoFinanceiro,
  TipoLancamentoFuncionario,
} from "@castelinho/shared";
import { registrarAuditoria } from "./eventos";

function validarData(dataIso: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dataIso) || Number.isNaN(new Date(`${dataIso}T12:00:00`).getTime())) {
    throw new Error("Informe uma data válida.");
  }
  return dataIso;
}

function dataLocalIso(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function validarPeriodo(dataInicio: string, dataFim: string): void {
  validarData(dataInicio);
  validarData(dataFim);
  if (dataInicio > dataFim) throw new Error("A data inicial não pode ser posterior à data final.");
}

export function registrarLancamentoFuncionario(
  db: Database.Database,
  input: NovoLancamentoFuncionarioInput,
  usuarioId: number,
): LancamentoFuncionario {
  const funcionarioNome = input.funcionarioNome.trim();
  if (!funcionarioNome) throw new Error("Informe o nome do funcionário.");
  if (!Number.isInteger(input.valorCentavos) || input.valorCentavos <= 0) {
    throw new Error("Informe um valor maior que zero.");
  }
  const dataCompetencia = validarData(input.dataCompetencia);
  const descricao = input.descricao?.trim() || null;

  const info = db.prepare(
    `INSERT INTO lancamentos_funcionarios
       (funcionario_nome, tipo, valor_centavos, data_competencia, descricao, usuario_id)
     VALUES (?, ?, ?, ?, ?, ?)`,
  ).run(funcionarioNome, input.tipo, input.valorCentavos, dataCompetencia, descricao, usuarioId);
  const id = Number(info.lastInsertRowid);
  registrarAuditoria(db, {
    usuarioId,
    acao: "registrar_lancamento_funcionario",
    entidade: "lancamento_funcionario",
    entidadeId: id,
    detalhes: { funcionarioNome, tipo: input.tipo, valorCentavos: input.valorCentavos, dataCompetencia, descricao },
  });
  return buscarLancamento(db, id);
}

function buscarLancamento(db: Database.Database, id: number): LancamentoFuncionario {
  interface Row {
    id: number; funcionario_nome: string; tipo: TipoLancamentoFuncionario; valor_centavos: number;
    data_competencia: string; descricao: string | null; usuario_nome: string; created_at: string;
  }
  const row = db.prepare<[number], Row>(
    `SELECT lf.id, lf.funcionario_nome, lf.tipo, lf.valor_centavos, lf.data_competencia,
            lf.descricao, u.nome AS usuario_nome, lf.created_at
     FROM lancamentos_funcionarios lf JOIN usuarios u ON u.id = lf.usuario_id WHERE lf.id = ?`,
  ).get(id);
  if (!row) throw new Error("Lançamento não encontrado.");
  return {
    id: row.id, funcionarioNome: row.funcionario_nome, tipo: row.tipo,
    valorCentavos: row.valor_centavos, dataCompetencia: row.data_competencia,
    descricao: row.descricao, usuarioNome: row.usuario_nome, criadoEm: row.created_at,
  };
}

export function listarLancamentosFuncionarios(
  db: Database.Database,
  dataInicio: string,
  dataFim: string,
): LancamentoFuncionario[] {
  validarPeriodo(dataInicio, dataFim);
  const ids = db.prepare<[string, string], { id: number }>(
    `SELECT id FROM lancamentos_funcionarios
     WHERE data_competencia BETWEEN ? AND ? ORDER BY data_competencia DESC, id DESC`,
  ).all(dataInicio, dataFim);
  return ids.map(({ id }) => buscarLancamento(db, id));
}

export function excluirLancamentoFuncionario(db: Database.Database, id: number, usuarioId: number): void {
  const atual = buscarLancamento(db, id);
  db.prepare("DELETE FROM lancamentos_funcionarios WHERE id = ?").run(id);
  registrarAuditoria(db, {
    usuarioId,
    acao: "excluir_lancamento_funcionario",
    entidade: "lancamento_funcionario",
    entidadeId: id,
    detalhes: atual,
  });
}

export function resumoFinanceiro(
  db: Database.Database,
  dataInicio: string,
  dataFim: string,
): ResumoFinanceiro {
  validarPeriodo(dataInicio, dataFim);

  const pagamentos = db.prepare<[], { comanda_id: number; forma: string; valor_centavos: number; created_at: string }>(
    "SELECT comanda_id, forma, valor_centavos, created_at FROM pagamentos",
  ).all().filter((p) => {
    const data = dataLocalIso(new Date(p.created_at));
    return data >= dataInicio && data <= dataFim;
  });
  const vendasCentavos = pagamentos.reduce((soma, p) => soma + p.valor_centavos, 0);
  const comandas = new Set(pagamentos.map((p) => p.comanda_id)).size;

  const movimentosCusto = db.prepare<[], { tipo: "venda" | "estorno"; custo_total_centavos: number; fechada_em: string }>(
    `SELECT me.tipo, me.custo_total_centavos, c.fechada_em
     FROM movimento_estoque me
     JOIN comanda_itens ci ON ci.id = me.comanda_item_id
     JOIN comandas c ON c.id = ci.comanda_id
     WHERE me.tipo IN ('venda','estorno') AND c.status = 'fechada' AND c.fechada_em IS NOT NULL`,
  ).all().filter((m) => {
    const data = dataLocalIso(new Date(m.fechada_em));
    return data >= dataInicio && data <= dataFim;
  });
  const custoMercadoriasVendidasCentavos = movimentosCusto.reduce(
    (soma, movimento) => soma + movimento.custo_total_centavos,
    0,
  );

  const lancamentos = listarLancamentosFuncionarios(db, dataInicio, dataFim);
  const pagamentosFuncionariosCentavos = lancamentos
    .filter((l) => l.tipo === "pagamento")
    .reduce((soma, l) => soma + l.valorCentavos, 0);
  const descontosFuncionariosCentavos = lancamentos
    .filter((l) => l.tipo === "desconto")
    .reduce((soma, l) => soma + l.valorCentavos, 0);
  const custoFuncionariosLiquidoCentavos = pagamentosFuncionariosCentavos - descontosFuncionariosCentavos;
  const taxaOnlineCentavos = pagamentos
    .filter((pagamento) => pagamento.forma === "online")
    .reduce((soma, pagamento) => soma + Math.round(pagamento.valor_centavos / 10), 0);
  const custosTotaisCentavos = custoMercadoriasVendidasCentavos + custoFuncionariosLiquidoCentavos + taxaOnlineCentavos;
  const lucroBrutoCentavos = vendasCentavos - custoMercadoriasVendidasCentavos;
  const lucroLiquidoCentavos = vendasCentavos - custosTotaisCentavos;

  return {
    dataInicio, dataFim, vendasCentavos, custoMercadoriasVendidasCentavos,
    pagamentosFuncionariosCentavos, descontosFuncionariosCentavos, custoFuncionariosLiquidoCentavos,
    taxaOnlineCentavos, custosTotaisCentavos, lucroBrutoCentavos, lucroLiquidoCentavos,
    margemBrutaPercentual: vendasCentavos > 0 ? Math.round((lucroBrutoCentavos / vendasCentavos) * 10_000) / 100 : 0,
    margemLiquidaPercentual: vendasCentavos > 0 ? Math.round((lucroLiquidoCentavos / vendasCentavos) * 10_000) / 100 : 0,
    comandas,
    lucroMedioPorComandaCentavos: comandas > 0 ? Math.round(lucroLiquidoCentavos / comandas) : 0,
  };
}
