import type Database from "better-sqlite3";
import { hashPin, verifyPin, pinDeDemonstracao, type NovoOperadorInput, type PerfilCodigo, type Usuario } from "@castelinho/shared";
import { registrarAuditoria } from "./eventos";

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

export function alterarPinUsuario(db: Database.Database, usuario: Usuario, novoPin: string): void {
  const { hash, salt } = gerarPinUnico(db, novoPin);
  db.prepare("UPDATE usuarios SET pin_hash = ?, pin_salt = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?")
    .run(hash, salt, usuario.id);
}

function gerarPinUnico(db: Database.Database, novoPin: string): ReturnType<typeof hashPin> {
  if (!/^\d{6}$/.test(novoPin) || pinDeDemonstracao(novoPin)) {
    throw new Error("Escolha um PIN pessoal de seis dígitos.");
  }
  const pins = db.prepare<[], Pick<UsuarioRow, "pin_hash" | "pin_salt">>(
    "SELECT pin_hash, pin_salt FROM usuarios WHERE deleted_at IS NULL",
  ).all();
  if (pins.some((row) => verifyPin(novoPin, { hash: row.pin_hash, salt: row.pin_salt }))) {
    throw new Error("Este PIN já está em uso.");
  }
  return hashPin(novoPin);
}

export function listarUsuarios(db: Database.Database): Usuario[] {
  return db.prepare<[], UsuarioRow>(`SELECT u.*, p.codigo AS perfil_codigo
    FROM usuarios u JOIN perfis p ON p.id = u.perfil_id
    WHERE u.deleted_at IS NULL ORDER BY u.ativo DESC, u.nome`).all().map(toUsuario);
}

export function criarUsuario(db: Database.Database, input: NovoOperadorInput, administradorId: number): void {
  const { hash, salt } = gerarPinUnico(db, input.pin);
  db.transaction(() => {
    const resultado = db.prepare(`INSERT INTO usuarios (nome, perfil_id, pin_hash, pin_salt)
      VALUES (?, (SELECT id FROM perfis WHERE codigo = ?), ?, ?)`).run(input.nome, input.perfil, hash, salt);
    registrarAuditoria(db, {
      usuarioId: administradorId, acao: "criar_usuario", entidade: "usuario", entidadeId: Number(resultado.lastInsertRowid),
    });
  })();
}

export function definirUsuarioAtivo(db: Database.Database, id: number, ativo: boolean): void {
  db.prepare("UPDATE usuarios SET ativo = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?")
    .run(Number(ativo), id);
}
