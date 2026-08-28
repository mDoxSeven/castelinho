/**
 * Gestão ampliada de estoque e resultado financeiro.
 *
 * O custo médio usa milésimos de centavo por unidade para continuar inteiro
 * mesmo quando a unidade é grama/ml. Cada movimento guarda o custo total em
 * centavos como fotografia contábil do momento da movimentação.
 */
export const sql = `
ALTER TABLE insumos ADD COLUMN categoria TEXT NOT NULL DEFAULT 'ingrediente'
  CHECK (categoria IN ('ingrediente','bebida','outro'));
ALTER TABLE insumos ADD COLUMN produto_id INTEGER REFERENCES produtos(id);
ALTER TABLE insumos ADD COLUMN custo_medio_millicentavos INTEGER NOT NULL DEFAULT 0;

ALTER TABLE movimento_estoque ADD COLUMN custo_total_centavos INTEGER NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX idx_insumos_produto ON insumos(produto_id) WHERE produto_id IS NOT NULL;
CREATE INDEX idx_insumos_categoria ON insumos(categoria);

-- Vincula as bebidas que já existem no cardápio. Uma unidade vendida consome
-- uma unidade do estoque; o vínculo também será criado ao cadastrar bebidas novas.
INSERT INTO insumos (nome, unidade, estoque_atual, estoque_minimo, categoria, produto_id)
SELECT p.nome, 'un', 0, 0, 'bebida', p.id
FROM produtos p
JOIN categorias c ON c.id = p.categoria_id
WHERE lower(c.nome) LIKE '%bebid%'
  AND p.deleted_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM insumos i WHERE i.produto_id = p.id);

INSERT OR IGNORE INTO ficha_tecnica (entidade_tipo, entidade_id, insumo_id, quantidade)
SELECT 'produto', i.produto_id, i.id, 1
FROM insumos i
WHERE i.categoria = 'bebida' AND i.produto_id IS NOT NULL;

CREATE TABLE lancamentos_funcionarios (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  funcionario_nome TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('pagamento','desconto')),
  valor_centavos INTEGER NOT NULL CHECK (valor_centavos > 0),
  data_competencia TEXT NOT NULL,
  descricao TEXT,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_lancamentos_funcionarios_data ON lancamentos_funcionarios(data_competencia);
CREATE INDEX idx_lancamentos_funcionarios_nome ON lancamentos_funcionarios(funcionario_nome);
`;
