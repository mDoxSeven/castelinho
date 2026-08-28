/**
 * Pedido feito pelo cliente no celular (QR da mesa) — fica pendente até o
 * caixa aceitar ou recusar; só vira item de comanda de verdade (e só então
 * imprime na cozinha) depois de aceito. `itens_json` guarda a montagem
 * completa (pizza meio a meio, borda, adicionais, observações) — a mesma
 * validação e cálculo de preço de `adicionarItemPizza`/`adicionarItemProduto`
 * roda de novo no aceite, então o preço nunca fica "congelado" errado.
 */
export const sql = `
CREATE TABLE pedidos_sugeridos (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mesa_id INTEGER NOT NULL REFERENCES mesas(id),
  itens_json TEXT NOT NULL,
  total_estimado_centavos INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendente' CHECK (status IN ('pendente','aceito','recusado')),
  respondido_por_usuario_id INTEGER REFERENCES usuarios(id),
  respondido_em TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_pedidos_sugeridos_status ON pedidos_sugeridos(status);
CREATE INDEX idx_pedidos_sugeridos_mesa ON pedidos_sugeridos(mesa_id);
`;
