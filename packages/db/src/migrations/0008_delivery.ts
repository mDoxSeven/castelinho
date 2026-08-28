/**
 * Fase 6 — delivery simplificado (endereço + taxa por bairro, sem fila de
 * status nem entregador com login próprio — o admin cuida disso sozinho).
 * `taxa_entrega_centavos` e `endereco_id` ficam em `comandas` porque a taxa
 * precisa ser "congelada" no momento em que o pedido é aberto: se o bairro
 * mudar de preço depois, pedidos antigos não podem mudar de valor.
 */
export const sql = `
CREATE TABLE bairros_taxa (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL UNIQUE,
  taxa_centavos INTEGER NOT NULL,
  ativo INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE enderecos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER NOT NULL REFERENCES clientes(id),
  bairro_taxa_id INTEGER REFERENCES bairros_taxa(id),
  endereco TEXT NOT NULL,
  complemento TEXT,
  referencia TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT
);
CREATE INDEX idx_enderecos_cliente ON enderecos(cliente_id);

ALTER TABLE comandas ADD COLUMN endereco_id INTEGER REFERENCES enderecos(id);
ALTER TABLE comandas ADD COLUMN taxa_entrega_centavos INTEGER;
`;
