import type Database from "better-sqlite3";
import { sugerirUpsell, type CestaHistorica } from "@castelinho/core";
import type { SugestaoUpsell } from "@castelinho/shared";

interface ItemLinha {
  tipo: "pizza" | "produto";
  produto_id: number | null;
  borda_id: number | null;
}

function chaveDoItem(row: ItemLinha): string | null {
  if (row.tipo === "produto" && row.produto_id != null) return `produto:${row.produto_id}`;
  if (row.tipo === "pizza" && row.borda_id != null) return `borda:${row.borda_id}`;
  return null;
}

function descreverChave(db: Database.Database, chave: string): string | null {
  const [tipo, idTexto] = chave.split(":");
  const id = Number(idTexto);
  if (tipo === "produto") {
    return db.prepare<[number], { nome: string }>("SELECT nome FROM produtos WHERE id = ?").get(id)?.nome ?? null;
  }
  if (tipo === "borda") {
    const nome = db.prepare<[number], { nome: string }>("SELECT nome FROM bordas WHERE id = ?").get(id)?.nome;
    return nome ? `Borda ${nome}` : null;
  }
  return null;
}

/**
 * Upsell contextual (seção 6, item 3): só sugere quando a comanda atual já
 * tem pizza (é a cena típica — fechar pedido de pizza sem bebida/borda) e
 * quando há histórico suficiente pra confiar na taxa de co-ocorrência.
 */
export function sugerirUpsellParaComanda(db: Database.Database, comandaId: number): SugestaoUpsell | null {
  interface HistoricoRow extends ItemLinha {
    comanda_id: number;
  }
  const historicoRows = db
    .prepare<[number], HistoricoRow>(
      `SELECT c.id AS comanda_id, ci.tipo, ci.produto_id, ci.borda_id
       FROM comandas c
       JOIN comanda_itens ci ON ci.comanda_id = c.id AND ci.cancelado_em IS NULL
       WHERE c.deleted_at IS NULL AND c.id != ?`,
    )
    .all(comandaId);

  const porComanda = new Map<number, { temPizza: boolean; chaves: Set<string> }>();
  for (const row of historicoRows) {
    const grupo = porComanda.get(row.comanda_id) ?? { temPizza: false, chaves: new Set<string>() };
    if (row.tipo === "pizza") grupo.temPizza = true;
    const chave = chaveDoItem(row);
    if (chave) grupo.chaves.add(chave);
    porComanda.set(row.comanda_id, grupo);
  }
  const historico: CestaHistorica[] = [...porComanda.values()].map((grupo) => ({
    temPizza: grupo.temPizza,
    chaves: [...grupo.chaves],
  }));

  const itensAtuais = db
    .prepare<[number], ItemLinha>(
      "SELECT tipo, produto_id, borda_id FROM comanda_itens WHERE comanda_id = ? AND cancelado_em IS NULL",
    )
    .all(comandaId);
  const comandaAtualTemPizza = itensAtuais.some((row) => row.tipo === "pizza");
  if (!comandaAtualTemPizza) return null;

  const chavesAtuais = itensAtuais.map(chaveDoItem).filter((chave): chave is string => chave != null);

  const sugestao = sugerirUpsell(historico, chavesAtuais);
  if (!sugestao) return null;

  const descricao = descreverChave(db, sugestao.chave);
  if (!descricao) return null;

  return { descricao, taxa: sugestao.taxa, amostras: sugestao.amostras };
}
