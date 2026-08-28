/**
 * Fase 2 — comandas e itens de pedido.
 *
 * `comanda_itens` guarda tanto pizzas (1 a 4 sabores via `item_sabores`,
 * fração igual entre eles) quanto produtos de catálogo comuns (`produto_id`).
 * Bordas/adicionais ficam presos ao item, não ao sabor — a política de
 * cobrança (por pizza ou por sabor) é aplicada em `packages/core` na hora de
 * calcular o preço, não na modelagem dos dados.
 */
export const sql = `
CREATE TABLE comandas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo TEXT NOT NULL CHECK (tipo IN ('mesa','balcao','retirada','delivery')),
  mesa_id INTEGER REFERENCES mesas(id),
  cliente_id INTEGER REFERENCES clientes(id),
  status TEXT NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta','fechada')),
  usuario_abertura_id INTEGER NOT NULL REFERENCES usuarios(id),
  observacoes TEXT,
  aberta_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  fechada_em TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  deleted_at TEXT
);
CREATE INDEX idx_comandas_status ON comandas(status);
CREATE INDEX idx_comandas_mesa ON comandas(mesa_id);

CREATE TABLE comanda_itens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  comanda_id INTEGER NOT NULL REFERENCES comandas(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('pizza','produto')),
  produto_id INTEGER REFERENCES produtos(id),
  tamanho_id INTEGER REFERENCES tamanhos(id),
  borda_id INTEGER REFERENCES bordas(id),
  quantidade INTEGER NOT NULL DEFAULT 1,
  preco_unitario_centavos INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','em_preparo','pronto','entregue')),
  cancelado_em TEXT,
  cancelado_motivo TEXT,
  cancelado_por_usuario_id INTEGER REFERENCES usuarios(id),
  criado_por_usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_comanda_itens_comanda ON comanda_itens(comanda_id);
CREATE INDEX idx_comanda_itens_status ON comanda_itens(status);

CREATE TABLE item_sabores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  comanda_item_id INTEGER NOT NULL REFERENCES comanda_itens(id),
  sabor_id INTEGER NOT NULL REFERENCES sabores(id),
  fracao REAL NOT NULL
);
CREATE INDEX idx_item_sabores_item ON item_sabores(comanda_item_id);

CREATE TABLE item_adicionais (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  comanda_item_id INTEGER NOT NULL REFERENCES comanda_itens(id),
  adicional_id INTEGER NOT NULL REFERENCES adicionais(id),
  quantidade INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX idx_item_adicionais_item ON item_adicionais(comanda_item_id);

CREATE TABLE item_observacoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  comanda_item_id INTEGER NOT NULL REFERENCES comanda_itens(id),
  texto TEXT NOT NULL
);
CREATE INDEX idx_item_observacoes_item ON item_observacoes(comanda_item_id);
`;
