import type Database from "better-sqlite3";
import type {
  CaixaSessao,
  FormaPagamento,
  MovimentoCaixa,
  RegistrarMovimentoCaixaInput,
  ResumoVendasCaixa,
  StatusCaixaSessao,
  TipoMovimentoCaixa,
} from "@castelinho/shared";
import { registrarAuditoria, registrarEvento } from "./eventos";

interface CaixaSessaoRow {
  id: number;
  status: StatusCaixaSessao;
  valor_abertura_centavos: number;
  valor_fechamento_informado_centavos: number | null;
  valor_fechamento_esperado_centavos: number | null;
  diferenca_centavos: number | null;
  aberta_em: string;
  fechada_em: string | null;
}

function mapSessao(row: CaixaSessaoRow): CaixaSessao {
  return {
    id: row.id,
    status: row.status,
    abertaEm: row.aberta_em,
    fechadaEm: row.fechada_em,
    valorAberturaCentavos: row.valor_abertura_centavos,
    valorFechamentoInformadoCentavos: row.valor_fechamento_informado_centavos,
    valorFechamentoEsperadoCentavos: row.valor_fechamento_esperado_centavos,
    diferencaCentavos: row.diferenca_centavos,
  };
}

const SELECT_SESSAO = `
  SELECT id, status, valor_abertura_centavos, valor_fechamento_informado_centavos,
         valor_fechamento_esperado_centavos, diferenca_centavos, aberta_em, fechada_em
  FROM caixa_sessoes
`;

export function buscarCaixaAberta(db: Database.Database): CaixaSessao | null {
  const row = db
    .prepare<[], CaixaSessaoRow>(`${SELECT_SESSAO} WHERE status = 'aberta' ORDER BY id DESC LIMIT 1`)
    .get();
  return row ? mapSessao(row) : null;
}

export function buscarCaixaPorId(db: Database.Database, id: number): CaixaSessao | null {
  const row = db.prepare<[number], CaixaSessaoRow>(`${SELECT_SESSAO} WHERE id = ?`).get(id);
  return row ? mapSessao(row) : null;
}

/** Só uma sessão de caixa aberta por vez — é o computador do caixa, não faz sentido duas simultâneas. */
export function abrirCaixa(
  db: Database.Database,
  valorAberturaCentavos: number,
  usuarioId: number,
): CaixaSessao {
  if (valorAberturaCentavos < 0) {
    throw new Error("Valor de abertura não pode ser negativo.");
  }
  if (buscarCaixaAberta(db)) {
    throw new Error("Já existe um caixa aberto. Feche o caixa atual antes de abrir outro.");
  }

  const abrir = db.transaction((): number => {
    const info = db
      .prepare(
        "INSERT INTO caixa_sessoes (usuario_abertura_id, valor_abertura_centavos) VALUES (?, ?)",
      )
      .run(usuarioId, valorAberturaCentavos);
    const sessaoId = Number(info.lastInsertRowid);
    registrarEvento(db, "caixa.aberto", { sessaoId, valorAberturaCentavos }, usuarioId);
    registrarAuditoria(db, {
      usuarioId,
      acao: "abrir_caixa",
      entidade: "caixa_sessao",
      entidadeId: sessaoId,
      detalhes: { valorAberturaCentavos },
    });
    return sessaoId;
  });

  return buscarCaixaPorId(db, abrir())!;
}

interface MovimentoRow {
  id: number;
  tipo: TipoMovimentoCaixa;
  valor_centavos: number;
  motivo: string;
  created_at: string;
}

export function registrarMovimentoCaixa(
  db: Database.Database,
  caixaSessaoId: number,
  input: RegistrarMovimentoCaixaInput,
  usuarioId: number,
): MovimentoCaixa {
  if (input.valorCentavos <= 0) {
    throw new Error("Valor do movimento precisa ser maior que zero.");
  }
  if (input.motivo.trim().length === 0) {
    throw new Error("Informe o motivo do movimento de caixa.");
  }
  const sessao = buscarCaixaPorId(db, caixaSessaoId);
  if (!sessao || sessao.status !== "aberta") {
    throw new Error("Caixa não está aberto.");
  }

  const inserir = db.transaction((): number => {
    const info = db
      .prepare(
        "INSERT INTO caixa_movimentos (caixa_sessao_id, tipo, valor_centavos, motivo, usuario_id) VALUES (?, ?, ?, ?, ?)",
      )
      .run(caixaSessaoId, input.tipo, input.valorCentavos, input.motivo.trim(), usuarioId);
    const movimentoId = Number(info.lastInsertRowid);
    registrarAuditoria(db, {
      usuarioId,
      acao: `caixa_${input.tipo}`,
      entidade: "caixa_movimento",
      entidadeId: movimentoId,
      detalhes: { valorCentavos: input.valorCentavos, motivo: input.motivo.trim() },
    });
    return movimentoId;
  });

  const movimentoId = inserir();
  const row = db
    .prepare<[number], MovimentoRow>(
      "SELECT id, tipo, valor_centavos, motivo, created_at FROM caixa_movimentos WHERE id = ?",
    )
    .get(movimentoId)!;
  return {
    id: row.id,
    tipo: row.tipo,
    valorCentavos: row.valor_centavos,
    motivo: row.motivo,
    createdAt: row.created_at,
  };
}

export function listarMovimentosCaixa(db: Database.Database, caixaSessaoId: number): MovimentoCaixa[] {
  const rows = db
    .prepare<[number], MovimentoRow>(
      "SELECT id, tipo, valor_centavos, motivo, created_at FROM caixa_movimentos WHERE caixa_sessao_id = ? ORDER BY created_at ASC",
    )
    .all(caixaSessaoId);
  return rows.map((row) => ({
    id: row.id,
    tipo: row.tipo,
    valorCentavos: row.valor_centavos,
    motivo: row.motivo,
    createdAt: row.created_at,
  }));
}

/** Fundo de troco + dinheiro recebido em pagamentos + suprimentos − sangrias (seção 5.6). */
export function calcularValorEsperadoCaixa(db: Database.Database, caixaSessaoId: number): number {
  const sessao = buscarCaixaPorId(db, caixaSessaoId);
  if (!sessao) throw new Error("Sessão de caixa não encontrada.");

  const { total: totalDinheiro } = db
    .prepare<[number], { total: number }>(
      "SELECT COALESCE(SUM(valor_centavos), 0) AS total FROM pagamentos WHERE caixa_sessao_id = ? AND forma = 'dinheiro'",
    )
    .get(caixaSessaoId)!;

  const { total: totalSuprimento } = db
    .prepare<[number], { total: number }>(
      "SELECT COALESCE(SUM(valor_centavos), 0) AS total FROM caixa_movimentos WHERE caixa_sessao_id = ? AND tipo = 'suprimento'",
    )
    .get(caixaSessaoId)!;

  const { total: totalSangria } = db
    .prepare<[number], { total: number }>(
      "SELECT COALESCE(SUM(valor_centavos), 0) AS total FROM caixa_movimentos WHERE caixa_sessao_id = ? AND tipo = 'sangria'",
    )
    .get(caixaSessaoId)!;

  return sessao.valorAberturaCentavos + totalDinheiro + totalSuprimento - totalSangria;
}

/** Conferência cega: o valor informado é pedido ANTES de revelar o esperado (isso é responsabilidade da tela, não daqui). */
export function fecharCaixa(
  db: Database.Database,
  caixaSessaoId: number,
  valorInformadoCentavos: number,
  usuarioId: number,
): CaixaSessao {
  const sessao = buscarCaixaPorId(db, caixaSessaoId);
  if (!sessao || sessao.status !== "aberta") {
    throw new Error("Caixa não está aberto.");
  }
  if (valorInformadoCentavos < 0) {
    throw new Error("Valor informado não pode ser negativo.");
  }

  const valorEsperado = calcularValorEsperadoCaixa(db, caixaSessaoId);
  const diferenca = valorInformadoCentavos - valorEsperado;

  const fechar = db.transaction(() => {
    db.prepare(
      `UPDATE caixa_sessoes
       SET status = 'fechada', usuario_fechamento_id = ?, valor_fechamento_informado_centavos = ?,
           valor_fechamento_esperado_centavos = ?, diferenca_centavos = ?,
           fechada_em = strftime('%Y-%m-%dT%H:%M:%fZ','now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = ?`,
    ).run(usuarioId, valorInformadoCentavos, valorEsperado, diferenca, caixaSessaoId);

    registrarEvento(
      db,
      "caixa.fechado",
      { sessaoId: caixaSessaoId, valorInformadoCentavos, valorEsperado, diferenca },
      usuarioId,
    );
    registrarAuditoria(db, {
      usuarioId,
      acao: "fechar_caixa",
      entidade: "caixa_sessao",
      entidadeId: caixaSessaoId,
      detalhes: { valorInformadoCentavos, valorEsperado, diferenca },
    });
  });
  fechar();

  return buscarCaixaPorId(db, caixaSessaoId)!;
}

/** Base do relatório impresso no fechamento (seção 5.6/7.1): total vendido, por forma de pagamento e nº de comandas. */
export function calcularResumoVendasCaixa(db: Database.Database, caixaSessaoId: number): ResumoVendasCaixa {
  const porForma = db
    .prepare<[number], { forma: FormaPagamento; total: number }>(
      `SELECT forma, SUM(valor_centavos) AS total
       FROM pagamentos WHERE caixa_sessao_id = ? GROUP BY forma ORDER BY forma`,
    )
    .all(caixaSessaoId);

  const { count, taxaOnline } = db
    .prepare<[number], { count: number; taxaOnline: number }>(
      `SELECT COUNT(DISTINCT comanda_id) AS count,
              COALESCE(SUM(CASE WHEN forma = 'online' THEN (valor_centavos + 5) / 10 ELSE 0 END), 0) AS taxaOnline
       FROM pagamentos WHERE caixa_sessao_id = ?`,
    )
    .get(caixaSessaoId)!;

  return {
    totalVendidoCentavos: porForma.reduce((acc, linha) => acc + linha.total, 0),
    numeroComandas: count,
    taxaOnlineCentavos: taxaOnline,
    totalPorForma: porForma.map((linha) => ({ forma: linha.forma, totalCentavos: linha.total })),
  };
}
