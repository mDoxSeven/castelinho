import { describe, expect, it } from "vitest";
import { encontrarPedidoDeSempre, type ComandaHistorica } from "./pedidoDeSempre";
import type { ItemSugeridoInput } from "@castelinho/shared";

const PIZZA_CALABRESA: ItemSugeridoInput = { tipo: "pizza", tamanhoId: 1, saborIds: [10] };
const PIZZA_MUSSARELA: ItemSugeridoInput = { tipo: "pizza", tamanhoId: 1, saborIds: [20] };
const COCA: ItemSugeridoInput = { tipo: "produto", produtoId: 5, tamanhoId: 99, quantidade: 1 };

describe("encontrarPedidoDeSempre", () => {
  it("sem histórico nenhum, não há 'de sempre'", () => {
    expect(encontrarPedidoDeSempre([])).toBeNull();
  });

  it("pedido feito só uma vez não vira 'de sempre' (exige repetição)", () => {
    const historico: ComandaHistorica[] = [{ comandaId: 1, abertaEm: 0, itens: [PIZZA_CALABRESA] }];
    expect(encontrarPedidoDeSempre(historico)).toBeNull();
  });

  it("a mesma combinação repetida 2x vira 'de sempre'", () => {
    const historico: ComandaHistorica[] = [
      { comandaId: 1, abertaEm: 0, itens: [PIZZA_CALABRESA, COCA] },
      { comandaId: 2, abertaEm: 1000, itens: [PIZZA_CALABRESA, COCA] },
    ];
    const resultado = encontrarPedidoDeSempre(historico);
    expect(resultado?.vezes).toBe(2);
    expect(resultado?.itens).toHaveLength(2);
  });

  it("ordem dos itens dentro da comanda não importa pra bater a assinatura", () => {
    const historico: ComandaHistorica[] = [
      { comandaId: 1, abertaEm: 0, itens: [PIZZA_CALABRESA, COCA] },
      { comandaId: 2, abertaEm: 1000, itens: [COCA, PIZZA_CALABRESA] },
    ];
    expect(encontrarPedidoDeSempre(historico)?.vezes).toBe(2);
  });

  it("escolhe a combinação mais frequente entre várias diferentes", () => {
    const historico: ComandaHistorica[] = [
      { comandaId: 1, abertaEm: 0, itens: [PIZZA_CALABRESA] },
      { comandaId: 2, abertaEm: 1000, itens: [PIZZA_CALABRESA] },
      { comandaId: 3, abertaEm: 2000, itens: [PIZZA_CALABRESA] },
      { comandaId: 4, abertaEm: 3000, itens: [PIZZA_MUSSARELA] },
      { comandaId: 5, abertaEm: 4000, itens: [PIZZA_MUSSARELA] },
    ];
    const resultado = encontrarPedidoDeSempre(historico);
    expect(resultado?.vezes).toBe(3);
    expect(resultado?.itens).toEqual([PIZZA_CALABRESA]);
  });

  it("em empate de frequência, prefere a combinação mais recente", () => {
    const historico: ComandaHistorica[] = [
      { comandaId: 1, abertaEm: 5000, itens: [PIZZA_MUSSARELA] },
      { comandaId: 2, abertaEm: 6000, itens: [PIZZA_MUSSARELA] },
      { comandaId: 3, abertaEm: 0, itens: [PIZZA_CALABRESA] },
      { comandaId: 4, abertaEm: 1000, itens: [PIZZA_CALABRESA] },
    ];
    const resultado = encontrarPedidoDeSempre(historico);
    expect(resultado?.itens).toEqual([PIZZA_MUSSARELA]);
  });

  it("pizza com sabores iguais mas em ordem diferente conta como a mesma combinação", () => {
    const historico: ComandaHistorica[] = [
      { comandaId: 1, abertaEm: 0, itens: [{ tipo: "pizza", tamanhoId: 1, saborIds: [10, 20] }] },
      { comandaId: 2, abertaEm: 1000, itens: [{ tipo: "pizza", tamanhoId: 1, saborIds: [20, 10] }] },
    ];
    expect(encontrarPedidoDeSempre(historico)?.vezes).toBe(2);
  });

  it("ignora comanda sem itens (todos cancelados, por exemplo)", () => {
    const historico: ComandaHistorica[] = [
      { comandaId: 1, abertaEm: 0, itens: [] },
      { comandaId: 2, abertaEm: 1000, itens: [PIZZA_CALABRESA] },
      { comandaId: 3, abertaEm: 2000, itens: [PIZZA_CALABRESA] },
    ];
    expect(encontrarPedidoDeSempre(historico)?.vezes).toBe(2);
  });
});
