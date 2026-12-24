export const sql = `
ALTER TABLE comandas ADD COLUMN bebida_promocional TEXT CHECK (bebida_promocional IN ('guarana','coca','sem'));
ALTER TABLE comanda_itens ADD COLUMN bebida_promocional TEXT CHECK (bebida_promocional IN ('guarana','coca'));
CREATE UNIQUE INDEX idx_brinde_ativo_comanda ON comanda_itens(comanda_id)
  WHERE bebida_promocional IS NOT NULL AND cancelado_em IS NULL;
`;
