/**
 * Estoque e ficha técnica (seção 5.7). Quantidades de insumo (peso/volume/
 * unidade) usam REAL, igual `item_sabores.fracao` — a regra de "sempre
 * centavos, nunca float" (seção 8) é só pra valores monetários.
 *
 * `ficha_tecnica` associa insumos a uma entidade vendável genérica
 * (sabor/produto/borda/adicional) via `entidade_tipo` + `entidade_id`, sem FK
 * direta pra cada tabela — mesmo padrão já usado no histórico de preços
 * (`auditoria.entidade_id`) pra não precisar de 4 tabelas de ficha técnica
 * separadas.
 */
export const sql = `
CREATE TABLE insumos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  unidade TEXT NOT NULL CHECK (unidade IN ('g','kg','ml','l','un')),
  estoque_atual REAL NOT NULL DEFAULT 0,
  estoque_minimo REAL NOT NULL DEFAULT 0,
  ativo INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT
);

CREATE TABLE ficha_tecnica (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entidade_tipo TEXT NOT NULL CHECK (entidade_tipo IN ('sabor','produto','borda','adicional')),
  entidade_id INTEGER NOT NULL,
  insumo_id INTEGER NOT NULL REFERENCES insumos(id),
  quantidade REAL NOT NULL,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE (entidade_tipo, entidade_id, insumo_id)
);
CREATE INDEX idx_ficha_tecnica_entidade ON ficha_tecnica(entidade_tipo, entidade_id);

-- Toda baixa (venda), estorno (cancelamento), compra e ajuste manual fica
-- registrado aqui, append-only, com o saldo resultante já calculado — dá pra
-- reconstruir o histórico de um insumo sem reprocessar nada.
CREATE TABLE movimento_estoque (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  insumo_id INTEGER NOT NULL REFERENCES insumos(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('venda','estorno','ajuste','compra')),
  quantidade REAL NOT NULL,
  saldo_apos REAL NOT NULL,
  comanda_item_id INTEGER REFERENCES comanda_itens(id),
  usuario_id INTEGER REFERENCES usuarios(id),
  observacao TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_movimento_estoque_insumo ON movimento_estoque(insumo_id);
CREATE INDEX idx_movimento_estoque_created_at ON movimento_estoque(created_at);
`;
