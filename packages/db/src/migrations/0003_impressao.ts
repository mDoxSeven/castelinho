/**
 * Fase 3 — impressão. Um registro de impressora por destino (cozinha, caixa,
 * entrega — seção 7.1); a fila é persistida ANTES de tentar enviar, então
 * nenhum job some se a impressora estiver desligada ou fora da rede.
 */
export const sql = `
CREATE TABLE impressoras (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  destino TEXT NOT NULL UNIQUE CHECK (destino IN ('cozinha','bar','caixa','entrega')),
  nome TEXT NOT NULL,
  tipo_conexao TEXT NOT NULL DEFAULT 'rede' CHECK (tipo_conexao IN ('rede')),
  host TEXT,
  porta INTEGER,
  ativa INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);

CREATE TABLE fila_impressao (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  impressora_id INTEGER NOT NULL REFERENCES impressoras(id),
  comanda_id INTEGER REFERENCES comandas(id),
  tipo TEXT NOT NULL CHECK (tipo IN ('cozinha','conta','entregador')),
  conteudo BLOB NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','enviando','impresso','falhou')),
  tentativas INTEGER NOT NULL DEFAULT 0,
  ultimo_erro TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_fila_impressao_status ON fila_impressao(status);
CREATE INDEX idx_fila_impressao_comanda ON fila_impressao(comanda_id);
`;
