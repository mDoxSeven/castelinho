import type { ItemSugeridoInput } from "@castelinho/shared";

/**
 * "O de sempre" (seção 6, item 4): ao identificar o cliente pelo telefone,
 * acha a combinação exata de itens que mais se repete entre os pedidos
 * passados dele — exige pelo menos 2 ocorrências, senão não é "de sempre",
 * é só um pedido de uma vez só.
 */
export const MINIMO_OCORRENCIAS_DE_SEMPRE = 2;

export interface ComandaHistorica {
  comandaId: number;
  abertaEm: number;
  itens: ItemSugeridoInput[];
}

export interface PedidoDeSempre {
  itens: ItemSugeridoInput[];
  vezes: number;
}

function assinaturaItem(item: ItemSugeridoInput): string {
  if (item.tipo === "pizza") {
    return JSON.stringify({
      tipo: "pizza",
      tamanhoId: item.tamanhoId,
      saborIds: [...item.saborIds].sort((a, b) => a - b),
      bordaId: item.bordaId ?? null,
      adicionalIds: [...(item.adicionalIds ?? [])].sort((a, b) => a - b),
    });
  }
  return JSON.stringify({
    tipo: "produto",
    produtoId: item.produtoId,
    tamanhoId: item.tamanhoId,
    quantidade: item.quantidade ?? 1,
    adicionalIds: [...(item.adicionalIds ?? [])].sort((a, b) => a - b),
  });
}

function assinaturaComanda(itens: ItemSugeridoInput[]): string {
  return itens
    .map(assinaturaItem)
    .sort()
    .join("|");
}

export function encontrarPedidoDeSempre(
  historico: ComandaHistorica[],
  minimoOcorrencias: number = MINIMO_OCORRENCIAS_DE_SEMPRE,
): PedidoDeSempre | null {
  interface Grupo {
    itens: ItemSugeridoInput[];
    vezes: number;
    maisRecente: number;
  }
  const porAssinatura = new Map<string, Grupo>();

  for (const comanda of historico) {
    if (comanda.itens.length === 0) continue;
    const chave = assinaturaComanda(comanda.itens);
    const atual = porAssinatura.get(chave);
    if (atual) {
      atual.vezes++;
      atual.maisRecente = Math.max(atual.maisRecente, comanda.abertaEm);
    } else {
      porAssinatura.set(chave, { itens: comanda.itens, vezes: 1, maisRecente: comanda.abertaEm });
    }
  }

  const candidatos = [...porAssinatura.values()].filter((grupo) => grupo.vezes >= minimoOcorrencias);
  if (candidatos.length === 0) return null;

  candidatos.sort((a, b) => b.vezes - a.vezes || b.maisRecente - a.maisRecente);
  const melhor = candidatos[0]!;
  return { itens: melhor.itens, vezes: melhor.vezes };
}
