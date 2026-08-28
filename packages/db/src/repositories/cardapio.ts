import type Database from "better-sqlite3";
import type {
  Adicional,
  Borda,
  Cardapio,
  CategoriaCardapio,
  CategoriaTipo,
  NovaBordaInput,
  NovaCategoriaInput,
  NovoAdicionalInput,
  NovoProdutoInput,
  NovoSaborInput,
  NovoTamanhoInput,
  Produto,
  ProdutoPreco,
  Sabor,
  SaborPreco,
  Tamanho,
} from "@castelinho/shared";
import { registrarAuditoria } from "./eventos";
import { sincronizarBebidasDoCardapio } from "./estoque";

function validarNome(nome: string): string {
  const limpo = nome.trim();
  if (limpo.length === 0) {
    throw new Error("Informe um nome.");
  }
  return limpo;
}

interface CategoriaRow {
  id: number;
  nome: string;
  tipo: CategoriaTipo;
  ordem: number;
}

interface SaborRow {
  id: number;
  categoria_id: number;
  nome: string;
  descricao: string | null;
  ativo: number;
  disponivel_hoje: number;
}

interface ProdutoRow {
  id: number;
  categoria_id: number;
  nome: string;
  descricao: string | null;
  ativo: number;
  disponivel_hoje: number;
}

interface PrecoRow {
  tamanho_id: number;
  preco_centavos: number;
}

export function buscarCardapio(db: Database.Database): Cardapio {
  const categoriaRows = db
    .prepare<[], CategoriaRow>(
      `SELECT id, nome, tipo, ordem FROM categorias WHERE deleted_at IS NULL ORDER BY ordem ASC`,
    )
    .all();

  const saborRows = db
    .prepare<[], SaborRow>(
      `SELECT id, categoria_id, nome, descricao, ativo, disponivel_hoje
       FROM sabores WHERE deleted_at IS NULL ORDER BY nome ASC`,
    )
    .all();
  const saborPrecoStmt = db.prepare<[number], PrecoRow>(
    `SELECT tamanho_id, preco_centavos FROM sabor_preco WHERE sabor_id = ?`,
  );
  const sabores: Sabor[] = saborRows.map((row) => ({
    id: row.id,
    categoriaId: row.categoria_id,
    nome: row.nome,
    descricao: row.descricao,
    ativo: row.ativo === 1,
    disponivelHoje: row.disponivel_hoje === 1,
    precos: saborPrecoStmt.all(row.id).map(
      (preco): SaborPreco => ({
        tamanhoId: preco.tamanho_id,
        precoCentavos: preco.preco_centavos,
      }),
    ),
  }));

  const produtoRows = db
    .prepare<[], ProdutoRow>(
      `SELECT id, categoria_id, nome, descricao, ativo, disponivel_hoje
       FROM produtos WHERE deleted_at IS NULL ORDER BY nome ASC`,
    )
    .all();
  const produtoPrecoStmt = db.prepare<[number], PrecoRow>(
    `SELECT tamanho_id, preco_centavos FROM produto_preco WHERE produto_id = ?`,
  );
  const produtos: Produto[] = produtoRows.map((row) => ({
    id: row.id,
    categoriaId: row.categoria_id,
    nome: row.nome,
    descricao: row.descricao,
    ativo: row.ativo === 1,
    disponivelHoje: row.disponivel_hoje === 1,
    precos: produtoPrecoStmt.all(row.id).map(
      (preco): ProdutoPreco => ({
        tamanhoId: preco.tamanho_id,
        precoCentavos: preco.preco_centavos,
      }),
    ),
  }));

  const categorias: CategoriaCardapio[] = categoriaRows.map((row) => ({
    id: row.id,
    nome: row.nome,
    tipo: row.tipo,
    ordem: row.ordem,
    sabores: sabores.filter((sabor) => sabor.categoriaId === row.id),
    produtos: produtos.filter((produto) => produto.categoriaId === row.id),
  }));

  const bordas: Borda[] = db
    .prepare<[], { id: number; nome: string; preco_centavos: number; ativo: number }>(
      `SELECT id, nome, preco_centavos, ativo FROM bordas WHERE deleted_at IS NULL ORDER BY nome ASC`,
    )
    .all()
    .map((row) => ({
      id: row.id,
      nome: row.nome,
      precoCentavos: row.preco_centavos,
      ativo: row.ativo === 1,
    }));

  const adicionais: Adicional[] = db
    .prepare<[], { id: number; nome: string; preco_centavos: number; ativo: number }>(
      `SELECT id, nome, preco_centavos, ativo FROM adicionais WHERE deleted_at IS NULL ORDER BY nome ASC`,
    )
    .all()
    .map((row) => ({
      id: row.id,
      nome: row.nome,
      precoCentavos: row.preco_centavos,
      ativo: row.ativo === 1,
    }));

  const tamanhos: Tamanho[] = db
    .prepare<[], { id: number; codigo: string; nome: string; ordem: number; fatias: number | null }>(
      `SELECT id, codigo, nome, ordem, fatias FROM tamanhos ORDER BY ordem ASC`,
    )
    .all()
    .map((row) => ({
      id: row.id,
      codigo: row.codigo,
      nome: row.nome,
      ordem: row.ordem,
      fatias: row.fatias,
    }));

  return { categorias, tamanhos, bordas, adicionais };
}

function validarPreco(precoCentavos: number): void {
  if (!Number.isInteger(precoCentavos) || precoCentavos < 0) {
    throw new Error("Preço inválido — precisa ser um valor em centavos, maior ou igual a zero.");
  }
}

export interface AtualizarPrecoSaborInput {
  saborId: number;
  tamanhoId: number;
  precoCentavos: number;
  usuarioId: number;
}

/** Preço por sabor+tamanho (seção 5.7) — upsert porque um sabor pode não ter linha de preço pra todo tamanho ainda. */
export function atualizarPrecoSabor(db: Database.Database, input: AtualizarPrecoSaborInput): void {
  validarPreco(input.precoCentavos);
  const anterior = db
    .prepare<[number, number], { preco_centavos: number }>(
      "SELECT preco_centavos FROM sabor_preco WHERE sabor_id = ? AND tamanho_id = ?",
    )
    .get(input.saborId, input.tamanhoId);

  db.prepare(
    `INSERT INTO sabor_preco (sabor_id, tamanho_id, preco_centavos) VALUES (@saborId, @tamanhoId, @precoCentavos)
     ON CONFLICT(sabor_id, tamanho_id) DO UPDATE SET
       preco_centavos = @precoCentavos, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
  ).run(input);

  registrarAuditoria(db, {
    usuarioId: input.usuarioId,
    acao: "alterar_preco",
    entidade: "sabor_preco",
    entidadeId: `${input.saborId}:${input.tamanhoId}`,
    detalhes: { precoAnteriorCentavos: anterior?.preco_centavos ?? null, precoNovoCentavos: input.precoCentavos },
  });
}

export interface AtualizarPrecoProdutoInput {
  produtoId: number;
  tamanhoId: number;
  precoCentavos: number;
  usuarioId: number;
}

export function atualizarPrecoProduto(db: Database.Database, input: AtualizarPrecoProdutoInput): void {
  validarPreco(input.precoCentavos);
  const anterior = db
    .prepare<[number, number], { preco_centavos: number }>(
      "SELECT preco_centavos FROM produto_preco WHERE produto_id = ? AND tamanho_id = ?",
    )
    .get(input.produtoId, input.tamanhoId);

  db.prepare(
    `INSERT INTO produto_preco (produto_id, tamanho_id, preco_centavos) VALUES (@produtoId, @tamanhoId, @precoCentavos)
     ON CONFLICT(produto_id, tamanho_id) DO UPDATE SET
       preco_centavos = @precoCentavos, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
  ).run(input);

  registrarAuditoria(db, {
    usuarioId: input.usuarioId,
    acao: "alterar_preco",
    entidade: "produto_preco",
    entidadeId: `${input.produtoId}:${input.tamanhoId}`,
    detalhes: { precoAnteriorCentavos: anterior?.preco_centavos ?? null, precoNovoCentavos: input.precoCentavos },
  });
}

export function atualizarPrecoBorda(
  db: Database.Database,
  bordaId: number,
  precoCentavos: number,
  usuarioId: number,
): void {
  validarPreco(precoCentavos);
  const anterior = db
    .prepare<[number], { preco_centavos: number }>(
      "SELECT preco_centavos FROM bordas WHERE id = ? AND deleted_at IS NULL",
    )
    .get(bordaId);
  if (!anterior) throw new Error("Borda não encontrada.");

  db.prepare(
    "UPDATE bordas SET preco_centavos = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
  ).run(precoCentavos, bordaId);

  registrarAuditoria(db, {
    usuarioId,
    acao: "alterar_preco",
    entidade: "borda",
    entidadeId: bordaId,
    detalhes: { precoAnteriorCentavos: anterior.preco_centavos, precoNovoCentavos: precoCentavos },
  });
}

export function atualizarPrecoAdicional(
  db: Database.Database,
  adicionalId: number,
  precoCentavos: number,
  usuarioId: number,
): void {
  validarPreco(precoCentavos);
  const anterior = db
    .prepare<[number], { preco_centavos: number }>(
      "SELECT preco_centavos FROM adicionais WHERE id = ? AND deleted_at IS NULL",
    )
    .get(adicionalId);
  if (!anterior) throw new Error("Adicional não encontrado.");

  db.prepare(
    "UPDATE adicionais SET preco_centavos = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
  ).run(precoCentavos, adicionalId);

  registrarAuditoria(db, {
    usuarioId,
    acao: "alterar_preco",
    entidade: "adicional",
    entidadeId: adicionalId,
    detalhes: { precoAnteriorCentavos: anterior.preco_centavos, precoNovoCentavos: precoCentavos },
  });
}

/**
 * Exclusão sempre lógica (`deleted_at`, seção 8) — nunca apaga a linha de
 * verdade, porque comandas antigas continuam referenciando o sabor/produto
 * pelo id e precisam seguir exibindo o nome certo pra sempre.
 */
function excluirEntidadeCardapio(
  db: Database.Database,
  tabela: "sabores" | "produtos" | "bordas" | "adicionais",
  entidade: "sabor" | "produto" | "borda" | "adicional",
  id: number,
  usuarioId: number,
): void {
  const existente = db
    .prepare<[number], { nome: string }>(`SELECT nome FROM ${tabela} WHERE id = ? AND deleted_at IS NULL`)
    .get(id);
  if (!existente) throw new Error("Item não encontrado (ou já excluído).");

  db.prepare(
    `UPDATE ${tabela} SET deleted_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'),
     updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`,
  ).run(id);

  registrarAuditoria(db, {
    usuarioId,
    acao: "excluir_item_cardapio",
    entidade,
    entidadeId: id,
    detalhes: { nome: existente.nome },
  });
}

export function excluirSabor(db: Database.Database, saborId: number, usuarioId: number): void {
  excluirEntidadeCardapio(db, "sabores", "sabor", saborId, usuarioId);
}

export function excluirProduto(db: Database.Database, produtoId: number, usuarioId: number): void {
  excluirEntidadeCardapio(db, "produtos", "produto", produtoId, usuarioId);
}

export function excluirBorda(db: Database.Database, bordaId: number, usuarioId: number): void {
  excluirEntidadeCardapio(db, "bordas", "borda", bordaId, usuarioId);
}

export function excluirAdicional(db: Database.Database, adicionalId: number, usuarioId: number): void {
  excluirEntidadeCardapio(db, "adicionais", "adicional", adicionalId, usuarioId);
}

/**
 * Cadastro (seção 5.7) — cria só a linha do cardápio; preço por tamanho
 * (sabor/produto) entra depois pela mesma tela de edição de preço que já
 * existe, então um item recém-criado aparece "sem preço" até alguém definir.
 */
export function criarCategoria(db: Database.Database, input: NovaCategoriaInput, usuarioId: number): number {
  const nome = validarNome(input.nome);
  const ordem =
    input.ordem ??
    (db.prepare<[], { max: number | null }>("SELECT MAX(ordem) AS max FROM categorias").get()?.max ?? 0) + 1;

  const info = db
    .prepare("INSERT INTO categorias (nome, tipo, ordem) VALUES (?, ?, ?)")
    .run(nome, input.tipo, ordem);
  const categoriaId = Number(info.lastInsertRowid);

  registrarAuditoria(db, {
    usuarioId,
    acao: "criar_categoria",
    entidade: "categoria",
    entidadeId: categoriaId,
    detalhes: { nome, tipo: input.tipo },
  });
  return categoriaId;
}

function buscarCategoria(db: Database.Database, categoriaId: number): { tipo: CategoriaTipo } | null {
  return (
    db
      .prepare<[number], { tipo: CategoriaTipo }>("SELECT tipo FROM categorias WHERE id = ? AND deleted_at IS NULL")
      .get(categoriaId) ?? null
  );
}

export function criarSabor(db: Database.Database, input: NovoSaborInput, usuarioId: number): number {
  const nome = validarNome(input.nome);
  const categoria = buscarCategoria(db, input.categoriaId);
  if (!categoria) throw new Error("Categoria não encontrada.");
  if (categoria.tipo !== "pizza_salgada" && categoria.tipo !== "pizza_doce") {
    throw new Error("Sabor só pode ser cadastrado numa categoria de pizza.");
  }

  const info = db
    .prepare("INSERT INTO sabores (categoria_id, nome, descricao) VALUES (?, ?, ?)")
    .run(input.categoriaId, nome, input.descricao?.trim() || null);
  const saborId = Number(info.lastInsertRowid);

  registrarAuditoria(db, {
    usuarioId,
    acao: "criar_sabor",
    entidade: "sabor",
    entidadeId: saborId,
    detalhes: { nome, categoriaId: input.categoriaId },
  });
  return saborId;
}

export function criarProduto(db: Database.Database, input: NovoProdutoInput, usuarioId: number): number {
  const nome = validarNome(input.nome);
  const categoria = buscarCategoria(db, input.categoriaId);
  if (!categoria) throw new Error("Categoria não encontrada.");
  if (categoria.tipo !== "produto") {
    throw new Error("Produto só pode ser cadastrado numa categoria do tipo produto.");
  }

  const info = db
    .prepare("INSERT INTO produtos (categoria_id, nome, descricao) VALUES (?, ?, ?)")
    .run(input.categoriaId, nome, input.descricao?.trim() || null);
  const produtoId = Number(info.lastInsertRowid);

  registrarAuditoria(db, {
    usuarioId,
    acao: "criar_produto",
    entidade: "produto",
    entidadeId: produtoId,
    detalhes: { nome, categoriaId: input.categoriaId },
  });
  sincronizarBebidasDoCardapio(db);
  return produtoId;
}

export function criarBorda(db: Database.Database, input: NovaBordaInput, usuarioId: number): number {
  const nome = validarNome(input.nome);
  validarPreco(input.precoCentavos);

  const info = db.prepare("INSERT INTO bordas (nome, preco_centavos) VALUES (?, ?)").run(nome, input.precoCentavos);
  const bordaId = Number(info.lastInsertRowid);

  registrarAuditoria(db, {
    usuarioId,
    acao: "criar_borda",
    entidade: "borda",
    entidadeId: bordaId,
    detalhes: { nome, precoCentavos: input.precoCentavos },
  });
  return bordaId;
}

export function criarAdicional(db: Database.Database, input: NovoAdicionalInput, usuarioId: number): number {
  const nome = validarNome(input.nome);
  validarPreco(input.precoCentavos);

  const info = db
    .prepare("INSERT INTO adicionais (nome, preco_centavos) VALUES (?, ?)")
    .run(nome, input.precoCentavos);
  const adicionalId = Number(info.lastInsertRowid);

  registrarAuditoria(db, {
    usuarioId,
    acao: "criar_adicional",
    entidade: "adicional",
    entidadeId: adicionalId,
    detalhes: { nome, precoCentavos: input.precoCentavos },
  });
  return adicionalId;
}

/** Tamanho não tem soft delete (é referenciado por sabor_preco/produto_preco/comanda_itens) — só cria, nunca exclui. */
export function criarTamanho(db: Database.Database, input: NovoTamanhoInput, usuarioId: number): number {
  const codigo = validarNome(input.codigo);
  const nome = validarNome(input.nome);
  const existente = db.prepare("SELECT id FROM tamanhos WHERE codigo = ?").get(codigo);
  if (existente) throw new Error("Já existe um tamanho com esse código.");

  const ordem =
    input.ordem ??
    (db.prepare<[], { max: number | null }>("SELECT MAX(ordem) AS max FROM tamanhos").get()?.max ?? 0) + 1;

  const info = db
    .prepare("INSERT INTO tamanhos (codigo, nome, ordem, fatias) VALUES (?, ?, ?, ?)")
    .run(codigo, nome, ordem, input.fatias ?? null);
  const tamanhoId = Number(info.lastInsertRowid);

  registrarAuditoria(db, {
    usuarioId,
    acao: "criar_tamanho",
    entidade: "tamanho",
    entidadeId: tamanhoId,
    detalhes: { codigo, nome },
  });
  return tamanhoId;
}

/** Marcar indisponível hoje (seção 5.7) — some do cardápio/TV na hora, mas não é exclusão: volta amanhã com um clique. */
export function definirDisponibilidadeHoje(
  db: Database.Database,
  tipo: "sabor" | "produto",
  id: number,
  disponivel: boolean,
  usuarioId: number,
): void {
  const tabela = tipo === "sabor" ? "sabores" : "produtos";
  const existente = db.prepare<[number], { nome: string }>(`SELECT nome FROM ${tabela} WHERE id = ? AND deleted_at IS NULL`).get(id);
  if (!existente) throw new Error("Item não encontrado.");

  db.prepare(
    `UPDATE ${tabela} SET disponivel_hoje = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`,
  ).run(disponivel ? 1 : 0, id);

  registrarAuditoria(db, {
    usuarioId,
    acao: disponivel ? "marcar_disponivel_hoje" : "marcar_indisponivel_hoje",
    entidade: tipo,
    entidadeId: id,
    detalhes: { nome: existente.nome },
  });
}
