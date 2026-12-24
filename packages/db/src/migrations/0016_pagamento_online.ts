export const sql = `
CREATE TABLE pagamentos_novos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  comanda_id INTEGER NOT NULL REFERENCES comandas(id),
  caixa_sessao_id INTEGER NOT NULL REFERENCES caixa_sessoes(id),
  forma TEXT NOT NULL CHECK (forma IN ('dinheiro','debito','credito','pix','vale_refeicao','online','fiado')),
  valor_centavos INTEGER NOT NULL,
  troco_centavos INTEGER,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
INSERT INTO pagamentos_novos SELECT * FROM pagamentos;
DROP TABLE pagamentos;
ALTER TABLE pagamentos_novos RENAME TO pagamentos;
CREATE INDEX idx_pagamentos_comanda ON pagamentos(comanda_id);
CREATE INDEX idx_pagamentos_sessao ON pagamentos(caixa_sessao_id);
`;
