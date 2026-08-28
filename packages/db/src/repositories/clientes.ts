import type Database from "better-sqlite3";
import type { Cliente, Endereco, NovoClienteInput, NovoEnderecoInput } from "@castelinho/shared";
import { normalizarTelefone } from "@castelinho/shared";
import { registrarAuditoria } from "./eventos";

interface ClienteRow {
  id: number;
  nome: string;
  telefone: string;
  email: string | null;
  observacoes: string | null;
}

const SELECT_CLIENTE = "SELECT id, nome, telefone, email, observacoes FROM clientes";

function mapCliente(row: ClienteRow): Cliente {
  return { id: row.id, nome: row.nome, telefone: row.telefone, email: row.email, observacoes: row.observacoes };
}

export function buscarClientePorId(db: Database.Database, id: number): Cliente | null {
  const row = db.prepare<[number], ClienteRow>(`${SELECT_CLIENTE} WHERE id = ? AND deleted_at IS NULL`).get(id);
  return row ? mapCliente(row) : null;
}

/** Busca por telefone pra "o de sempre" no balcão/delivery (seção 5.1) — compara só os dígitos. */
export function buscarClientePorTelefone(db: Database.Database, telefone: string): Cliente | null {
  const normalizado = normalizarTelefone(telefone);
  if (normalizado.length === 0) return null;
  const row = db
    .prepare<[string], ClienteRow>(`${SELECT_CLIENTE} WHERE telefone_normalizado = ? AND deleted_at IS NULL`)
    .get(normalizado);
  return row ? mapCliente(row) : null;
}

/**
 * Busca por nome (parcial, sem diferenciar maiúsculas) ou telefone (só os
 * dígitos, parcial) — tela de cadastro. Sem termo, lista tudo; com termo, no
 * máximo 50 resultados pra não travar a tela com uma base grande.
 */
export function buscarClientes(db: Database.Database, termo?: string): Cliente[] {
  const busca = termo?.trim() ?? "";
  if (busca.length === 0) {
    const rows = db
      .prepare<[], ClienteRow>(`${SELECT_CLIENTE} WHERE deleted_at IS NULL ORDER BY nome ASC`)
      .all();
    return rows.map(mapCliente);
  }

  const condicoes = ["nome LIKE ? COLLATE NOCASE"];
  const parametros: string[] = [`%${busca}%`];

  const telefoneBusca = normalizarTelefone(busca);
  if (telefoneBusca.length > 0) {
    condicoes.push("telefone_normalizado LIKE ?");
    parametros.push(`%${telefoneBusca}%`);
  }

  const rows = db
    .prepare<
      string[],
      ClienteRow
    >(`${SELECT_CLIENTE} WHERE deleted_at IS NULL AND (${condicoes.join(" OR ")}) ORDER BY nome ASC LIMIT 50`)
    .all(...parametros);
  return rows.map(mapCliente);
}

export function criarCliente(db: Database.Database, input: NovoClienteInput): Cliente {
  const nome = input.nome.trim();
  const telefoneNormalizado = normalizarTelefone(input.telefone);
  if (nome.length === 0) {
    throw new Error("Informe o nome do cliente.");
  }
  if (telefoneNormalizado.length === 0) {
    throw new Error("Informe o telefone do cliente.");
  }

  const info = db
    .prepare(
      `INSERT INTO clientes (nome, telefone, telefone_normalizado, email, observacoes)
       VALUES (@nome, @telefone, @telefoneNormalizado, @email, @observacoes)`,
    )
    .run({
      nome,
      telefone: input.telefone.trim(),
      telefoneNormalizado,
      email: input.email?.trim() || null,
      observacoes: input.observacoes?.trim() || null,
    });

  return buscarClientePorId(db, Number(info.lastInsertRowid))!;
}

export function atualizarCliente(db: Database.Database, id: number, input: NovoClienteInput): Cliente {
  const nome = input.nome.trim();
  const telefoneNormalizado = normalizarTelefone(input.telefone);
  if (nome.length === 0) {
    throw new Error("Informe o nome do cliente.");
  }
  if (telefoneNormalizado.length === 0) {
    throw new Error("Informe o telefone do cliente.");
  }
  if (!buscarClientePorId(db, id)) {
    throw new Error("Cliente não encontrado.");
  }

  db.prepare(
    `UPDATE clientes SET nome = @nome, telefone = @telefone, telefone_normalizado = @telefoneNormalizado,
     email = @email, observacoes = @observacoes, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
     WHERE id = @id`,
  ).run({
    id,
    nome,
    telefone: input.telefone.trim(),
    telefoneNormalizado,
    email: input.email?.trim() || null,
    observacoes: input.observacoes?.trim() || null,
  });

  return buscarClientePorId(db, id)!;
}

/**
 * Exclusão lógica (`deleted_at`, seção 8) — comandas antigas continuam com o
 * `clienteId` apontando pra ele, só some da busca/cadastro daqui pra frente.
 */
export function excluirCliente(db: Database.Database, id: number, usuarioId: number): void {
  const cliente = buscarClientePorId(db, id);
  if (!cliente) throw new Error("Cliente não encontrado.");

  db.prepare(
    `UPDATE clientes SET deleted_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'),
     updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`,
  ).run(id);

  registrarAuditoria(db, {
    usuarioId,
    acao: "excluir_cliente",
    entidade: "cliente",
    entidadeId: id,
    detalhes: { nome: cliente.nome, telefone: cliente.telefone },
  });
}

interface EnderecoRow {
  id: number;
  cliente_id: number;
  bairro_taxa_id: number | null;
  bairro_nome: string | null;
  endereco: string;
  complemento: string | null;
  referencia: string | null;
}

const SELECT_ENDERECO = `
  SELECT e.id, e.cliente_id, e.bairro_taxa_id, bt.nome AS bairro_nome, e.endereco, e.complemento, e.referencia
  FROM enderecos e
  LEFT JOIN bairros_taxa bt ON bt.id = e.bairro_taxa_id
`;

function mapEndereco(row: EnderecoRow): Endereco {
  return {
    id: row.id,
    clienteId: row.cliente_id,
    bairroTaxaId: row.bairro_taxa_id,
    bairroNome: row.bairro_nome,
    endereco: row.endereco,
    complemento: row.complemento,
    referencia: row.referencia,
  };
}

export function listarEnderecosDoCliente(db: Database.Database, clienteId: number): Endereco[] {
  const rows = db
    .prepare<[number], EnderecoRow>(`${SELECT_ENDERECO} WHERE e.cliente_id = ? AND e.deleted_at IS NULL ORDER BY e.id DESC`)
    .all(clienteId);
  return rows.map(mapEndereco);
}

export function criarEndereco(db: Database.Database, input: NovoEnderecoInput): Endereco {
  const endereco = input.endereco.trim();
  if (endereco.length === 0) {
    throw new Error("Informe o endereço.");
  }

  const info = db
    .prepare(
      `INSERT INTO enderecos (cliente_id, bairro_taxa_id, endereco, complemento, referencia)
       VALUES (@clienteId, @bairroTaxaId, @endereco, @complemento, @referencia)`,
    )
    .run({
      clienteId: input.clienteId,
      bairroTaxaId: input.bairroTaxaId ?? null,
      endereco,
      complemento: input.complemento?.trim() || null,
      referencia: input.referencia?.trim() || null,
    });

  const row = db
    .prepare<[number], EnderecoRow>(`${SELECT_ENDERECO} WHERE e.id = ?`)
    .get(Number(info.lastInsertRowid))!;
  return mapEndereco(row);
}
