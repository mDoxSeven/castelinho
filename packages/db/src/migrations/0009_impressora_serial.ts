/**
 * Fase 7 — impressora Bluetooth e serial (seção 7.1/7.4): o pareamento
 * Bluetooth em si é feito no Windows (que expõe o dispositivo pareado como
 * uma porta COM virtual), então "serial" cobre os dois casos — impressora
 * térmica portátil pareada por Bluetooth e impressora serial antiga — com o
 * mesmo mecanismo. `tipo_conexao` ganha um CHECK mais largo, então a tabela
 * precisa ser recriada (mesmo padrão da 0005/0006/0007).
 */
export const sql = `
CREATE TABLE impressoras_novo (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  destino TEXT NOT NULL UNIQUE CHECK (destino IN ('cozinha','bar','caixa','entrega')),
  nome TEXT NOT NULL,
  tipo_conexao TEXT NOT NULL DEFAULT 'rede' CHECK (tipo_conexao IN ('rede','serial')),
  host TEXT,
  porta INTEGER,
  caminho_serial TEXT,
  ativa INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
INSERT INTO impressoras_novo (id, destino, nome, tipo_conexao, host, porta, ativa, created_at, updated_at)
  SELECT id, destino, nome, tipo_conexao, host, porta, ativa, created_at, updated_at FROM impressoras;
DROP TABLE impressoras;
ALTER TABLE impressoras_novo RENAME TO impressoras;
`;
