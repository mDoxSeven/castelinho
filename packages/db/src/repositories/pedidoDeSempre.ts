import type Database from "better-sqlite3";
import { encontrarPedidoDeSempre, type ComandaHistorica } from "@castelinho/core";
import type { ItemSugeridoInput, PedidoDeSempre } from "@castelinho/shared";

interface ComandaRow {
  comanda_id: number;
  aberta_em: string;
}

interface ItemRow {
  item_id: number;
  tipo: "pizza" | "produto";
  produto_id: number | null;
  tamanho_id: number | null;
  borda_id: number | null;
  quantidade: number;
}

/**
 * "O de sempre" (seção 6, item 4): olha todo o histórico do cliente (qualquer
 * tipo de comanda, aberta ou fechada) e acha a combinação de itens que mais
 * se repete — devolve já no formato que `adicionarItemPizza`/
 * `adicionarItemProduto` aceitam, pronto pra lançar em um clique.
 */
export function buscarPedidoDeSempre(db: Database.Database, clienteId: number): PedidoDeSempre | null {
  const comandas = db
    .prepare<[number], ComandaRow>(
      "SELECT id AS comanda_id, aberta_em FROM comandas WHERE cliente_id = ? AND deleted_at IS NULL",
    )
    .all(clienteId);
  if (comandas.length === 0) return null;

  const itensStmt = db.prepare<[number], ItemRow>(
    `SELECT id AS item_id, tipo, produto_id, tamanho_id, borda_id, quantidade
     FROM comanda_itens
     WHERE comanda_id = ? AND cancelado_em IS NULL`,
  );
  const saboresStmt = db.prepare<[number], { sabor_id: number }>(
    "SELECT sabor_id FROM item_sabores WHERE comanda_item_id = ?",
  );
  const adicionaisStmt = db.prepare<[number], { adicional_id: number }>(
    "SELECT adicional_id FROM item_adicionais WHERE comanda_item_id = ?",
  );

  const historico: ComandaHistorica[] = comandas.map((comanda) => {
    const itens: ItemSugeridoInput[] = itensStmt.all(comanda.comanda_id).map((row) => {
      const adicionalIds = adicionaisStmt.all(row.item_id).map((a) => a.adicional_id);
      if (row.tipo === "pizza") {
        return {
          tipo: "pizza",
          tamanhoId: row.tamanho_id!,
          saborIds: saboresStmt.all(row.item_id).map((s) => s.sabor_id),
          bordaId: row.borda_id ?? undefined,
          adicionalIds: adicionalIds.length > 0 ? adicionalIds : undefined,
        };
      }
      return {
        tipo: "produto",
        produtoId: row.produto_id!,
        tamanhoId: row.tamanho_id!,
        quantidade: row.quantidade,
        adicionalIds: adicionalIds.length > 0 ? adicionalIds : undefined,
      };
    });
    return { comandaId: comanda.comanda_id, abertaEm: new Date(comanda.aberta_em).getTime(), itens };
  });

  return encontrarPedidoDeSempre(historico);
}
