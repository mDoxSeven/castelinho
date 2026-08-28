import type { ItemStatus } from "@castelinho/shared";

export interface ItemParaTotal {
  precoUnitarioCentavos: number;
  quantidade: number;
  canceladoEm: string | null;
}

/** Total da comanda: soma dos itens não cancelados. Taxa de serviço é decidida só no fechamento (Fase 5). */
export function calcularTotalComanda(itens: ItemParaTotal[]): number {
  return itens
    .filter((item) => item.canceladoEm == null)
    .reduce((acc, item) => acc + item.precoUnitarioCentavos * item.quantidade, 0);
}

/** Um item só pode ser cancelado antes de ser entregue ao cliente. */
export function podeCancelarItem(status: ItemStatus): boolean {
  return status !== "entregue";
}
