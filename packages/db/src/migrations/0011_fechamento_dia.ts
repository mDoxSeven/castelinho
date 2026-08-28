/**
 * Cupom de fechamento do dia (seção 5.8): mais um `tipo` na fila de
 * impressão — mesmo motivo da 0005/0006/0007, recria a tabela com o CHECK
 * mais largo e copia os dados.
 */
export const sql = `
CREATE TABLE fila_impressao_novo (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  impressora_id INTEGER NOT NULL REFERENCES impressoras(id),
  comanda_id INTEGER REFERENCES comandas(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('cozinha','conta','entregador','recibo','relatorio_caixa','mesa_qr','fechamento_dia')),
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
