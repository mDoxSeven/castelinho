/**
 * Detecção de pedido duplicado (seção 6, item 5) — erro comum de operação:
 * duplo toque em "adicionar" lança a mesma pizza/produto duas vezes na
 * mesma comanda. Sempre um aviso, nunca um bloqueio — o operador decide.
 */
const JANELA_DUPLICADO_MS = 3 * 60 * 1000;

export interface ItemParaCompararDuplicidade {
  tipo: "pizza" | "produto";
  tamanhoId: number | null;
  produtoId: number | null;
  bordaId: number | null;
  saborIds: number[];
  adicionalIds: number[];
  criadoEm: string;
}

export interface NovoItemParaVerificarDuplicidade {
  tipo: "pizza" | "produto";
  tamanhoId: number;
  produtoId?: number;
  bordaId?: number;
  saborIds?: number[];
  adicionalIds?: number[];
}

function mesmoConjunto(a: number[], b: number[]): boolean {
  if (a.length !== b.length) return false;
  const setA = new Set(a);
  return b.every((id) => setA.has(id));
}

/** `agora` é injetado (não `Date.now()` interno) pra dar pra testar com horários fixos. */
export function existeItemDuplicadoRecente(
  itensAtivos: ItemParaCompararDuplicidade[],
  novo: NovoItemParaVerificarDuplicidade,
  agora: number,
  janelaMs: number = JANELA_DUPLICADO_MS,
): boolean {
  return itensAtivos.some((item) => {
    if (item.tipo !== novo.tipo) return false;
    if (agora - new Date(item.criadoEm).getTime() > janelaMs) return false;
    if (item.tamanhoId !== novo.tamanhoId) return false;
    if ((item.bordaId ?? null) !== (novo.bordaId ?? null)) return false;
    if (!mesmoConjunto(item.adicionalIds, novo.adicionalIds ?? [])) return false;

    if (novo.tipo === "pizza") {
      return mesmoConjunto(item.saborIds, novo.saborIds ?? []);
    }
    return item.produtoId === (novo.produtoId ?? null);
  });
}
