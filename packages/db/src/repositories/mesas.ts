import type Database from "better-sqlite3";
import type { Mesa, MesaStatus } from "@castelinho/shared";

interface MesaRow {
  id: number;
  numero: number;
  nome: string | null;
  capacidade: number;
  status: MesaStatus;
}

function mapMesa(row: MesaRow): Mesa {
  return {
    id: row.id,
    numero: row.numero,
    nome: row.nome,
    capacidade: row.capacidade,
    status: row.status,
  };
}

export function listarMesas(db: Database.Database): Mesa[] {
  const rows = db
    .prepare<[], MesaRow>(
      `SELECT id, numero, nome, capacidade, status
       FROM mesas
       WHERE deleted_at IS NULL
       ORDER BY numero ASC`,
    )
    .all();
  return rows.map(mapMesa);
}

export function buscarMesaPorId(db: Database.Database, id: number): Mesa | null {
  const row = db
    .prepare<[number], MesaRow>(
      `SELECT id, numero, nome, capacidade, status FROM mesas WHERE id = ? AND deleted_at IS NULL`,
    )
    .get(id);
  return row ? mapMesa(row) : null;
}
