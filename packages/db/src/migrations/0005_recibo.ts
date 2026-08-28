/**
 * Fase 5 — o cupom de fechamento (seção 5.6/7.1) é um novo `tipo` na fila de
 * impressão. SQLite não altera CHECK de coluna existente, então recriamos a
 * tabela (mesmo formato, só o CHECK de `tipo` mais largo) e copiamos os dados.
 */
export const sql = `
CREATE TABLE fila_impressao_novo (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  impressora_id INTEGER NOT NULL REFERENCES impressoras(id),
  comanda_id INTEGER REFERENCES comandas(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('cozinha','conta','entregador','recibo')),
  conteudo BLOB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','enviando','impresso','falhou')),
  tentativas INTEGER NOT NULL DEFAULT 0,
  ultimo_erro TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
INSERT INTO fila_impressao_novo SELECT * FROM fila_impressao;
DROP TABLE fila_impressao;
ALTER TABLE fila_impressao_novo RENAME TO fila_impressao;
CREATE INDEX idx_fila_impressao_status ON fila_impressao(status);
CREATE INDEX idx_fila_impressao_comanda ON fila_impressao(comanda_id);
`;
