import type Database from "better-sqlite3";

/** Grava um evento de domínio append-only (seção 4), base do event sourcing leve do sistema. */
export function registrarEvento(
  db: Database.Database,
  tipo: string,
  payload: unknown,
  usuarioId: number | null,
): void {
  db.prepare("INSERT INTO eventos (tipo, payload, usuario_id) VALUES (?, ?, ?)").run(
    tipo,
    JSON.stringify(payload),
    usuarioId,
  );
}

export interface RegistrarAuditoriaInput {
  usuarioId: number | null;
  acao: string;
  entidade: string;
  entidadeId?: string | number | null;
  detalhes?: unknown;
}

export function registrarAuditoria(db: Database.Database, input: RegistrarAuditoriaInput): void {
  db.prepare(
    "INSERT INTO auditoria (usuario_id, acao, entidade, entidade_id, detalhes) VALUES (?, ?, ?, ?, ?)",
  ).run(
    input.usuarioId,
    input.acao,
    input.entidade,
    input.entidadeId != null ? String(input.entidadeId) : null,
    input.detalhes != null ? JSON.stringify(input.detalhes) : null,
  );
}
