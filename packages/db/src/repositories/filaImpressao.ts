import type Database from "better-sqlite3";
import type { FilaImpressaoJob, StatusFilaImpressao, TipoConexaoImpressora, TipoImpressao } from "@castelinho/shared";

interface FilaRow {
  id: number;
  impressora_id: number;
  impressora_nome: string;
  comanda_id: number | null;
  tipo: TipoImpressao;
  status: StatusFilaImpressao;
  tentativas: number;
  ultimo_erro: string | null;
  created_at: string;
}

interface JobParaEnviarRow extends FilaRow {
  conteudo: Buffer;
  impressora_tipo_conexao: TipoConexaoImpressora;
  impressora_host: string | null;
  impressora_porta: number | null;
  impressora_caminho_serial: string | null;
  nome_windows: string | null;
  baud_rate: number;
  papel_mm: 58 | 80;
}

function mapJob(row: FilaRow): FilaImpressaoJob {
  return {
    id: row.id,
    impressoraId: row.impressora_id,
    impressoraNome: row.impressora_nome,
    comandaId: row.comanda_id,
    tipo: row.tipo,
    status: row.status,
    tentativas: row.tentativas,
    ultimoErro: row.ultimo_erro,
    createdAt: row.created_at,
  };
}

const SELECT_JOB = `
  SELECT f.id, f.impressora_id, i.nome AS impressora_nome, f.comanda_id, f.tipo,
         f.status, f.tentativas, f.ultimo_erro, f.created_at
  FROM fila_impressao f
  JOIN impressoras i ON i.id = f.impressora_id
`;

const SELECT_JOB_PARA_ENVIAR = `
  SELECT f.id, f.impressora_id, i.nome AS impressora_nome, f.comanda_id, f.tipo,
         f.status, f.tentativas, f.ultimo_erro, f.created_at, f.conteudo,
         i.metodo_envio AS impressora_tipo_conexao, i.host AS impressora_host,
         i.porta AS impressora_porta, i.caminho_serial AS impressora_caminho_serial,
         i.nome_windows, i.baud_rate, i.papel_mm
  FROM fila_impressao f
  JOIN impressoras i ON i.id = f.impressora_id
`;

export interface JobParaEnviar extends FilaImpressaoJob {
  conteudo: Buffer;
  impressoraTipoConexao: TipoConexaoImpressora;
  impressoraHost: string | null;
  impressoraPorta: number | null;
  impressoraCaminhoSerial: string | null;
  impressoraNomeWindows: string | null;
  impressoraBaudRate: number;
  impressoraPapelMm: 58 | 80;
}

function mapJobParaEnviar(row: JobParaEnviarRow): JobParaEnviar {
  return {
    ...mapJob(row),
    conteudo: row.conteudo,
    impressoraTipoConexao: row.impressora_tipo_conexao,
    impressoraHost: row.impressora_host,
    impressoraPorta: row.impressora_porta,
    impressoraCaminhoSerial: row.impressora_caminho_serial,
    impressoraNomeWindows: row.nome_windows,
    impressoraBaudRate: row.baud_rate,
    impressoraPapelMm: row.papel_mm,
  };
}

export interface EnfileirarInput {
  impressoraId: number;
  comandaId: number | null;
  tipo: TipoImpressao;
  conteudo: Buffer;
}

/** Grava o job ANTES de qualquer tentativa de envio — nada se perde se a impressora estiver fora do ar. */
export function enfileirarImpressao(db: Database.Database, input: EnfileirarInput): number {
  const info = db
    .prepare(
      "INSERT INTO fila_impressao (impressora_id, comanda_id, tipo, conteudo) VALUES (?, ?, ?, ?)",
    )
    .run(input.impressoraId, input.comandaId, input.tipo, input.conteudo);
  if (input.tipo === "cozinha" && input.comandaId != null) {
    db.prepare("UPDATE comandas SET etapa_entrega='cozinha' WHERE id=? AND tipo='delivery' AND etapa_entrega='recebido'").run(input.comandaId);
  }
  return Number(info.lastInsertRowid);
}

export function buscarJobParaEnviar(db: Database.Database, jobId: number): JobParaEnviar | null {
  const row = db.prepare<[number], JobParaEnviarRow>(`${SELECT_JOB_PARA_ENVIAR} WHERE f.id = ? AND NOT EXISTS (SELECT 1 FROM comandas c WHERE c.id=f.comanda_id AND c.deleted_at IS NOT NULL)`).get(jobId);
  return row ? mapJobParaEnviar(row) : null;
}

export function marcarEnviando(db: Database.Database, jobId: number): void {
  db.prepare(
    "UPDATE fila_impressao SET status = 'enviando', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
  ).run(jobId);
}

export function marcarImpresso(db: Database.Database, jobId: number): void {
  db.prepare(
    "UPDATE fila_impressao SET status = 'impresso', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
  ).run(jobId);
}

export function marcarFalhou(db: Database.Database, jobId: number, erro: string): void {
  db.prepare(
    `UPDATE fila_impressao
     SET status = 'falhou', tentativas = tentativas + 1, ultimo_erro = ?,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
     WHERE id = ?`,
  ).run(erro, jobId);
}

export function listarFila(db: Database.Database): FilaImpressaoJob[] {
  const rows = db.prepare<[], FilaRow>(`${SELECT_JOB} ORDER BY f.created_at DESC LIMIT 50`).all();
  return rows.map(mapJob);
}

/** Jobs elegíveis pro sweep de retry: falharam e ainda não bateram o teto de tentativas (seção 7.1: 3 tentativas). */
export function listarJobsParaRetry(db: Database.Database, maxTentativas = 3): JobParaEnviar[] {
  const rows = db
    .prepare<
      [number],
      JobParaEnviarRow
    >(`${SELECT_JOB_PARA_ENVIAR} WHERE f.status = 'falhou' AND f.tentativas < ? AND i.metodo_envio <> 'windows' AND NOT EXISTS (SELECT 1 FROM comandas c WHERE c.id=f.comanda_id AND c.deleted_at IS NOT NULL) ORDER BY f.created_at ASC`)
    .all(maxTentativas);
  return rows.map(mapJobParaEnviar);
}

export function listarPorComanda(db: Database.Database, comandaId: number): FilaImpressaoJob[] {
  const rows = db
    .prepare<[number], FilaRow>(`${SELECT_JOB} WHERE f.comanda_id = ? ORDER BY f.created_at ASC`)
    .all(comandaId);
  return rows.map(mapJob);
}

export interface ImpressaoCozinhaFalha {
  jobId: number;
  comandaId: number;
  tentativas: number;
  ultimoErro: string | null;
}

/**
 * Reimpressão inteligente (seção 6, item 12): olha só a ÚLTIMA tentativa de
 * via da cozinha de cada comanda — se ela esgotou as tentativas, o pedido não
 * some (chega pelo banco/TV normalmente), mas o papel provavelmente não saiu,
 * então o caixa precisa saber e a TV precisa marcar "NÃO IMPRESSO".
 */
export function listarImpressoesCozinhaFalhas(
  db: Database.Database,
  maxTentativas = 3,
): ImpressaoCozinhaFalha[] {
  const rows = db
    .prepare<
      [],
      { job_id: number; comanda_id: number; status: StatusFilaImpressao; tentativas: number; ultimo_erro: string | null }
    >(
      `SELECT f.id AS job_id, f.comanda_id, f.status, f.tentativas, f.ultimo_erro
       FROM fila_impressao f
       JOIN comandas c ON c.id=f.comanda_id AND c.deleted_at IS NULL
       JOIN (
         SELECT comanda_id, MAX(id) AS ultimo_id
         FROM fila_impressao
         WHERE tipo = 'cozinha' AND comanda_id IS NOT NULL
         GROUP BY comanda_id
       ) ultimos ON ultimos.ultimo_id = f.id`,
    )
    .all();

  return rows
    .filter((row) => row.status === "falhou" && row.tentativas >= maxTentativas)
    .map((row) => ({
      jobId: row.job_id,
      comandaId: row.comanda_id,
      tentativas: row.tentativas,
      ultimoErro: row.ultimo_erro,
    }));
}
