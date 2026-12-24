export const sql = `
DROP INDEX IF EXISTS idx_brinde_ativo_comanda;
CREATE INDEX idx_brinde_ativo_comanda ON comanda_itens(comanda_id)
  WHERE bebida_promocional IS NOT NULL AND cancelado_em IS NULL;
`;
