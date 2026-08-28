import { describe, expect, it } from "vitest";
import {
  CONFIG_FORNO_PADRAO,
  classificarPorte,
  estimarTemposDePreparo,
  sugerirFornadas,
  type PizzaEmFila,
} from "./forno";

describe("classificarPorte", () => {
  it("classifica pelo número de fatias", () => {
    expect(classificarPorte(6)).toBe("pequena");
    expect(classificarPorte(8)).toBe("media");
    expect(classificarPorte(12)).toBe("grande");
  });

  it("tamanho sem fatias cadastradas cai no porte médio", () => {
    expect(classificarPorte(null)).toBe("media");
  });
});

describe("estimarTemposDePreparo", () => {
  it("uma pizza sozinha leva o tempo do porte dela", () => {
    const fila: PizzaEmFila[] = [{ itemId: 1, porte: "media", entrouEm: 0 }];
    const estimativas = estimarTemposDePreparo(fila);
    expect(estimativas).toEqual([{ itemId: 1, loteIndex: 0, minutosEstimados: 13 }]);
  });

  it("pizzas que cabem no mesmo lote saem juntas, no tempo do porte mais lento", () => {
    const fila: PizzaEmFila[] = [
      { itemId: 1, porte: "pequena", entrouEm: 0 },
      { itemId: 2, porte: "grande", entrouEm: 1000 },
    ];
    const estimativas = estimarTemposDePreparo(fila);
    expect(estimativas).toEqual([
      { itemId: 1, loteIndex: 0, minutosEstimados: 17 },
      { itemId: 2, loteIndex: 0, minutosEstimados: 17 },
    ]);
  });

  it("quando estoura a capacidade do forno, o próximo lote soma o tempo do anterior", () => {
    const config = { capacidadeForno: 2, tempoMinutosPorPorte: CONFIG_FORNO_PADRAO.tempoMinutosPorPorte };
    const fila: PizzaEmFila[] = [
      { itemId: 1, porte: "media", entrouEm: 0 },
      { itemId: 2, porte: "media", entrouEm: 1 },
      { itemId: 3, porte: "media", entrouEm: 2 },
    ];
    const estimativas = estimarTemposDePreparo(fila, config);
    expect(estimativas.find((e) => e.itemId === 1)?.minutosEstimados).toBe(13);
    expect(estimativas.find((e) => e.itemId === 2)?.minutosEstimados).toBe(13);
    expect(estimativas.find((e) => e.itemId === 3)?.minutosEstimados).toBe(26);
  });

  it("fila vazia não gera estimativa nenhuma", () => {
    expect(estimarTemposDePreparo([])).toEqual([]);
  });
});

describe("sugerirFornadas", () => {
  it("agrupa pizzas do mesmo porte que chegaram dentro da tolerância", () => {
    const fila: PizzaEmFila[] = [
      { itemId: 1, porte: "media", entrouEm: 0 },
      { itemId: 2, porte: "media", entrouEm: 2 * 60_000 },
    ];
    const fornadas = sugerirFornadas(fila);
    expect(fornadas).toEqual([{ porte: "media", itens: [1, 2] }]);
  });

  it("não agrupa quem chegou fora da janela de 5 minutos — não penaliza quem chegou antes", () => {
    const fila: PizzaEmFila[] = [
      { itemId: 1, porte: "media", entrouEm: 0 },
      { itemId: 2, porte: "media", entrouEm: 6 * 60_000 },
    ];
    const fornadas = sugerirFornadas(fila);
    expect(fornadas).toEqual([
      { porte: "media", itens: [1] },
      { porte: "media", itens: [2] },
    ]);
  });

  it("não mistura portes diferentes no mesmo lote", () => {
    const fila: PizzaEmFila[] = [
      { itemId: 1, porte: "pequena", entrouEm: 0 },
      { itemId: 2, porte: "grande", entrouEm: 1 },
    ];
    const fornadas = sugerirFornadas(fila);
    expect(fornadas).toEqual([
      { porte: "pequena", itens: [1] },
      { porte: "grande", itens: [2] },
    ]);
  });

  it("respeita a capacidade do forno mesmo dentro da tolerância", () => {
    const fila: PizzaEmFila[] = [
      { itemId: 1, porte: "media", entrouEm: 0 },
      { itemId: 2, porte: "media", entrouEm: 1 },
      { itemId: 3, porte: "media", entrouEm: 2 },
    ];
    const fornadas = sugerirFornadas(fila, 2);
    expect(fornadas).toEqual([
      { porte: "media", itens: [1, 2] },
      { porte: "media", itens: [3] },
    ]);
  });
});
