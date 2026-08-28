/**
 * Fase 5 — caixa e pagamento. `pagamentos` guarda o valor que efetivamente
 * conta pro total da comanda (não o valor físico entregue em dinheiro — o
 * troco fica num campo separado, só informativo pro cupom).
 *
 * `caixa_sessoes`: uma sessão por período de trabalho, com conferência cega
 * (o operador informa o que contou antes do sistema revelar o esperado).
 */
export const sql = `
CREATE TABLE caixa_sessoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  status TEXT NOT NULL DEFAULT 'aberta' CHECK (status IN ('aberta','fechada')),
  usuario_abertura_id INTEGER NOT NULL REFERENCES usuarios(id),
  usuario_fechamento_id INTEGER REFERENCES usuarios(id),
  valor_abertura_centavos INTEGER NOT NULL,
  valor_fechamento_informado_centavos INTEGER,
  valor_fechamento_esperado_centavos INTEGER,
  diferenca_centavos INTEGER,
  aberta_em TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  fechada_em TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_caixa_sessoes_status ON caixa_sessoes(status);

CREATE TABLE caixa_movimentos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  caixa_sessao_id INTEGER NOT NULL REFERENCES caixa_sessoes(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('sangria','suprimento')),
  valor_centavos INTEGER NOT NULL,
  motivo TEXT NOT NULL,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_caixa_movimentos_sessao ON caixa_movimentos(caixa_sessao_id);

CREATE TABLE pagamentos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  comanda_id INTEGER NOT NULL REFERENCES comandas(id),
  caixa_sessao_id INTEGER NOT NULL REFERENCES caixa_sessoes(id),
  forma TEXT NOT NULL CHECK (forma IN ('dinheiro','debito','credito','pix','vale_refeicao','fiado')),
  valor_centavos INTEGER NOT NULL,
  troco_centavos INTEGER,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_pagamentos_comanda ON pagamentos(comanda_id);
CREATE INDEX idx_pagamentos_sessao ON pagamentos(caixa_sessao_id);
`;
