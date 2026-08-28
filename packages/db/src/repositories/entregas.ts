import type Database from "better-sqlite3";
import { roteirizarEntregas, type EntregaPendente } from "@castelinho/core";
import type { EntregaRoteirizada } from "@castelinho/shared";

interface EntregaRow {
  comanda_id: number;
  bairro_nome: string | null;
  endereco: string | null;
  cliente_nome: string | null;
  pronta_em: string;
}

/**
 * Fila de entregas prontas pra sair (seção 6, item 9): comanda delivery com
 * todo item ativo pronto/entregue e pelo menos um pronto — mesmo critério de
 * "pronta" já usado no painel de senhas, só filtrado pro tipo delivery.
 */
export function listarFilaDeEntregas(db: Database.Database): EntregaRoteirizada[] {
  const rows = db
    .prepare<[], EntregaRow>(
      `SELECT c.id AS comanda_id, bt.nome AS bairro_nome, e.endereco, cl.nome AS cliente_nome,
              MAX(ci.updated_at) AS pronta_em
       FROM comandas c
       JOIN comanda_itens ci ON ci.comanda_id = c.id AND ci.cancelado_em IS NULL
       LEFT JOIN enderecos e ON e.id = c.endereco_id
       LEFT JOIN bairros_taxa bt ON bt.id = e.bairro_taxa_id
       LEFT JOIN clientes cl ON cl.id = c.cliente_id
       WHERE c.tipo = 'delivery' AND c.status = 'aberta' AND c.deleted_at IS NULL
       GROUP BY c.id
       HAVING SUM(CASE WHEN ci.status NOT IN ('pronto','entregue') THEN 1 ELSE 0 END) = 0
          AND SUM(CASE WHEN ci.status = 'pronto' THEN 1 ELSE 0 END) > 0`,
    )
    .all();

  const entregas: EntregaPendente[] = rows.map((row) => ({
    comandaId: row.comanda_id,
    bairro: row.bairro_nome,
    prontaEm: new Date(row.pronta_em).getTime(),
  }));

  const detalhesPorComanda = new Map(rows.map((row) => [row.comanda_id, row]));

  return roteirizarEntregas(entregas).map((rota) => {
    const detalhe = detalhesPorComanda.get(rota.comandaId)!;
    return {
      comandaId: rota.comandaId,
      bairro: detalhe.bairro_nome,
      endereco: detalhe.endereco,
      clienteNome: detalhe.cliente_nome,
      posicao: rota.posicao,
      motivo: rota.motivo,
    };
  });
}
