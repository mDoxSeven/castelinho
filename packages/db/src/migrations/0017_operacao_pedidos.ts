export const sql = `
ALTER TABLE comandas ADD COLUMN pagamento_previsto TEXT CHECK (pagamento_previsto IN ('dinheiro','debito','credito','pix','online','fiado'));
ALTER TABLE comandas ADD COLUMN etapa_entrega TEXT NOT NULL DEFAULT 'recebido' CHECK (etapa_entrega IN ('recebido','cozinha','em_preparo','pronto','saiu_entrega','entregue'));
UPDATE comandas SET etapa_entrega='entregue' WHERE status='fechada';
ALTER TABLE pagamentos ADD COLUMN acrescimo_credito_centavos INTEGER NOT NULL DEFAULT 0;
`;
