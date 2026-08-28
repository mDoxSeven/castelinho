import type Database from "better-sqlite3";
import { calcularPrecoComboSugerido, sugerirCombos, type CestaParaCombo } from "@castelinho/core";
import type { SugestaoCombo } from "@castelinho/shared";

interface ItemLinha {
  comanda_id: number;
  tipo: "pizza" | "produto";
  produto_id: number | null;
  borda_id: number | null;
  preco_unitario_centavos: number;
}

function chavesDoItem(row: ItemLinha): string[] {
  if (row.tipo === "pizza") {
    return row.borda_id != null ? ["pizza", `borda:${row.borda_id}`] : ["pizza"];
  }
  return row.produto_id != null ? [`produto:${row.produto_id}`] : [];
}

function descreverChave(db: Database.Database, chave: string): string | null {
  if (chave === "pizza") return "Pizza (qualquer sabor)";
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

/** Preço "real" da chave: média do que já foi cobrado (pizza/produto) ou preço atual cadastrado (borda). */
function precoDaChave(
  db: Database.Database,
  chave: string,
  precoStats: Map<string, { soma: number; contagem: number }>,
): number | null {
  if (chave.startsWith("borda:")) {
    const id = Number(chave.split(":")[1]);
    return db.prepare<[number], { preco_centavos: number }>("SELECT preco_centavos FROM bordas WHERE id = ?").get(id)
      ?.preco_centavos ?? null;
  }
  const stats = precoStats.get(chave);
  return stats ? Math.round(stats.soma / stats.contagem) : null;
}

/**
 * Sugestão de preço de combo (seção 6, item 10): pares de itens vendidos
 * juntos com frequência que ainda não viraram combo formal (o sistema não
 * tem cadastro de combo, então nenhum par nunca "já é" um).
 */
export function sugerirCombosDoCardapio(db: Database.Database, limite = 5): SugestaoCombo[] {
  const rows = db
    .prepare<[], ItemLinha>(
      `SELECT ci.comanda_id, ci.tipo, ci.produto_id, ci.borda_id, ci.preco_unitario_centavos
       FROM comanda_itens ci
       JOIN comandas c ON c.id = ci.comanda_id
       WHERE ci.cancelado_em IS NULL AND c.deleted_at IS NULL`,
    )
    .all();

  const porComanda = new Map<number, Set<string>>();
  const precoStats = new Map<string, { soma: number; contagem: number }>();

  for (const row of rows) {
    const chaves = chavesDoItem(row);
    if (chaves.length === 0) continue;

    const grupo = porComanda.get(row.comanda_id) ?? new Set<string>();
    for (const chave of chaves) grupo.add(chave);
    porComanda.set(row.comanda_id, grupo);

    if (row.tipo === "pizza") {
      const stats = precoStats.get("pizza") ?? { soma: 0, contagem: 0 };
      stats.soma += row.preco_unitario_centavos;
      stats.contagem += 1;
      precoStats.set("pizza", stats);
    } else if (row.produto_id != null) {
      const chave = `produto:${row.produto_id}`;
      const stats = precoStats.get(chave) ?? { soma: 0, contagem: 0 };
      stats.soma += row.preco_unitario_centavos;
      stats.contagem += 1;
      precoStats.set(chave, stats);
    }
  }

  const historico: CestaParaCombo[] = [...porComanda.values()].map((chaves) => ({ chaves: [...chaves] }));

  return sugerirCombos(historico, undefined, limite)
    .map((par): SugestaoCombo | null => {
      const descricaoA = descreverChave(db, par.chaveA);
      const descricaoB = descreverChave(db, par.chaveB);
      const precoA = precoDaChave(db, par.chaveA, precoStats);
      const precoB = precoDaChave(db, par.chaveB, precoStats);
      if (descricaoA == null || descricaoB == null || precoA == null || precoB == null) return null;

      const precoAvulsoSomadoCentavos = precoA + precoB;
      const precoComboSugeridoCentavos = calcularPrecoComboSugerido(precoAvulsoSomadoCentavos);
      return {
        descricaoA,
        descricaoB,
        vezes: par.vezes,
        precoAvulsoSomadoCentavos,
        precoComboSugeridoCentavos,
        economiaClienteCentavos: precoAvulsoSomadoCentavos - precoComboSugeridoCentavos,
      };
    })
    .filter((sugestao): sugestao is SugestaoCombo => sugestao != null);
}
