/**
 * Relatório de fechamento de caixa (seção 5.6/7.1) é mais um `tipo` na fila
 * de impressão — mesmo motivo da 0005: SQLite não altera CHECK de coluna
 * existente, recriamos a tabela com o CHECK mais largo e copiamos os dados.
 */
export const sql = `
CREATE TABLE fila_impressao_novo (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  impressora_id INTEGER NOT NULL REFERENCES impressoras(id),
  comanda_id INTEGER REFERENCES comandas(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('cozinha','conta','entregador','recibo','relatorio_caixa')),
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
