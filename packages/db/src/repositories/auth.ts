import type Database from "better-sqlite3";
import { verifyPin, type PerfilCodigo, type Usuario } from "@castelinho/shared";

interface UsuarioRow {
  id: number;
  nome: string;
  perfil_codigo: PerfilCodigo;
  pin_hash: string;
  pin_salt: string;
  ativo: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

function toUsuario(row: UsuarioRow): Usuario {
  return {
    id: row.id,
    nome: row.nome,
    perfil: row.perfil_codigo,
    ativo: row.ativo === 1,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

const SELECT_USUARIOS_ATIVOS = `
  SELECT u.id, u.nome, p.codigo AS perfil_codigo, u.pin_hash, u.pin_salt,
         u.ativo, u.created_at, u.updated_at, u.deleted_at
  FROM usuarios u
  JOIN perfis p ON p.id = u.perfil_id
  WHERE u.ativo = 1 AND u.deleted_at IS NULL
`;

/**
 * Login por PIN (seção 5.9): não há índice único por PIN (ele é hasheado com
 * salt individual), então comparamos contra os usuários ativos. Isso é
 * aceitável porque o quadro de funcionários de uma pizzaria é pequeno — não
 * um índice de milhões de contas.
 */
export function autenticarPorPin(db: Database.Database, pin: string): Usuario | null {
  const rows = db.prepare<[], UsuarioRow>(SELECT_USUARIOS_ATIVOS).all();
  for (const row of rows) {
    if (verifyPin(pin, { hash: row.pin_hash, salt: row.pin_salt })) {
      return toUsuario(row);
    }
  }
  return null;
}

export function buscarUsuarioPorId(db: Database.Database, id: number): Usuario | null {
  const row = db
    .prepare<[number], UsuarioRow>(
      `SELECT u.id, u.nome, p.codigo AS perfil_codigo, u.pin_hash, u.pin_salt,
              u.ativo, u.created_at, u.updated_at, u.deleted_at
       FROM usuarios u
       JOIN perfis p ON p.id = u.perfil_id
       WHERE u.id = ?`,
    )
    .get(id);
  return row ? toUsuario(row) : null;
}
