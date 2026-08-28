import { describe, expect, it } from "vitest";
import { existeItemDuplicadoRecente, type ItemParaCompararDuplicidade } from "./duplicidade";

const AGORA = new Date("2026-01-10T20:00:00.000Z").getTime();

function haMinutos(minutos: number): string {
  return new Date(AGORA - minutos * 60_000).toISOString();
}

describe("existeItemDuplicadoRecente", () => {
  it("detecta a mesma pizza (mesmos sabores, tamanho e borda) lançada há menos de 3 minutos", () => {
    const itens: ItemParaCompararDuplicidade[] = [
      {
        tipo: "pizza",
        tamanhoId: 1,
        produtoId: null,
        bordaId: 2,
        saborIds: [10, 20],
        adicionalIds: [],
        criadoEm: haMinutos(1),
      },
    ];
    expect(
      existeItemDuplicadoRecente(itens, { tipo: "pizza", tamanhoId: 1, bordaId: 2, saborIds: [20, 10] }, AGORA),
    ).toBe(true);
  });

  it("não acusa fora da janela de 3 minutos", () => {
    const itens: ItemParaCompararDuplicidade[] = [
      {
        tipo: "pizza",
        tamanhoId: 1,
        produtoId: null,
        bordaId: null,
        saborIds: [10],
        adicionalIds: [],
        criadoEm: haMinutos(4),
      },
    ];
    expect(existeItemDuplicadoRecente(itens, { tipo: "pizza", tamanhoId: 1, saborIds: [10] }, AGORA)).toBe(false);
  });

  it("sabores diferentes não é duplicado, mesmo tamanho/borda iguais", () => {
    const itens: ItemParaCompararDuplicidade[] = [
      {
        tipo: "pizza",
        tamanhoId: 1,
        produtoId: null,
        bordaId: null,
        saborIds: [10, 20],
        adicionalIds: [],
        criadoEm: haMinutos(1),
      },
    ];
    expect(existeItemDuplicadoRecente(itens, { tipo: "pizza", tamanhoId: 1, saborIds: [10, 30] }, AGORA)).toBe(
      false,
    );
  });

  it("detecta produto igual (mesmo produtoId, tamanho e adicionais) há pouco tempo", () => {
    const itens: ItemParaCompararDuplicidade[] = [
      {
        tipo: "produto",
        tamanhoId: 5,
        produtoId: 99,
        bordaId: null,
        saborIds: [],
        adicionalIds: [1, 2],
        criadoEm: haMinutos(2),
      },
    ];
    expect(
      existeItemDuplicadoRecente(
        itens,
        { tipo: "produto", tamanhoId: 5, produtoId: 99, adicionalIds: [2, 1] },
        AGORA,
      ),
    ).toBe(true);
  });

  it("produto com adicionais diferentes não é duplicado", () => {
    const itens: ItemParaCompararDuplicidade[] = [
      {
        tipo: "produto",
        tamanhoId: 5,
        produtoId: 99,
        bordaId: null,
        saborIds: [],
        adicionalIds: [1],
        criadoEm: haMinutos(1),
      },
    ];
    expect(
      existeItemDuplicadoRecente(itens, { tipo: "produto", tamanhoId: 5, produtoId: 99, adicionalIds: [] }, AGORA),
    ).toBe(false);
  });

  it("pizza e produto nunca colidem entre si", () => {
    const itens: ItemParaCompararDuplicidade[] = [
      {
        tipo: "produto",
        tamanhoId: 1,
        produtoId: 7,
        bordaId: null,
        saborIds: [],
        adicionalIds: [],
        criadoEm: haMinutos(1),
      },
    ];
    expect(existeItemDuplicadoRecente(itens, { tipo: "pizza", tamanhoId: 1, saborIds: [7] }, AGORA)).toBe(false);
  });

  it("itens cancelados não devem ser passados (responsabilidade do chamador) — lista vazia nunca acusa", () => {
    expect(existeItemDuplicadoRecente([], { tipo: "pizza", tamanhoId: 1, saborIds: [10] }, AGORA)).toBe(false);
  });
});
