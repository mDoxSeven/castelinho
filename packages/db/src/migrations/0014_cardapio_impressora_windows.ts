export const sql = `
ALTER TABLE tamanhos ADD COLUMN ativo INTEGER NOT NULL DEFAULT 1;
ALTER TABLE tamanhos ADD COLUMN max_sabores INTEGER NOT NULL DEFAULT 4 CHECK(max_sabores BETWEEN 1 AND 4);
ALTER TABLE bordas ADD COLUMN preco_definido INTEGER NOT NULL DEFAULT 1;
-- Mantemos tipo_conexao para compatibilidade com o CHECK legado e preservamos a fila e suas FKs.
ALTER TABLE impressoras ADD COLUMN metodo_envio TEXT NOT NULL DEFAULT 'rede' CHECK(metodo_envio IN ('rede','serial','windows'));
UPDATE impressoras SET metodo_envio = tipo_conexao;
ALTER TABLE impressoras ADD COLUMN nome_windows TEXT;
ALTER TABLE impressoras ADD COLUMN baud_rate INTEGER NOT NULL DEFAULT 9600;
ALTER TABLE impressoras ADD COLUMN papel_mm INTEGER NOT NULL DEFAULT 80;
`;
