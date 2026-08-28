import { describe, expect, it } from "vitest";
import { calcularConsumoDoItem, calcularNivelEstoque } from "./estoque";

describe("calcularNivelEstoque (seção 5.7)", () => {
  it("estoque zerado ou negativo é sempre crítico", () => {
    expect(calcularNivelEstoque({ estoqueAtual: 0, estoqueMinimo: 5, consumoNaJanela: 0, janelaHoras: 24 })).toBe(
      "critico",
    );
    expect(calcularNivelEstoque({ estoqueAtual: -2, estoqueMinimo: 5, consumoNaJanela: 0, janelaHoras: 24 })).toBe(
      "critico",
    );
  });

  it("estoque abaixo ou igual ao mínimo cadastrado é baixo", () => {
    expect(calcularNivelEstoque({ estoqueAtual: 5, estoqueMinimo: 5, consumoNaJanela: 0, janelaHoras: 24 })).toBe(
      "baixo",
    );
    expect(calcularNivelEstoque({ estoqueAtual: 3, estoqueMinimo: 5, consumoNaJanela: 0, janelaHoras: 24 })).toBe(
      "baixo",
    );
  });

  it("sem consumo na janela e acima do mínimo, fica ok", () => {
    expect(calcularNivelEstoque({ estoqueAtual: 50, estoqueMinimo: 5, consumoNaJanela: 0, janelaHoras: 24 })).toBe(
      "ok",
    );
  });

  it("acima do mínimo mas o ritmo de venda de hoje esgota em até 2h vira crítico", () => {
    // 10 restantes, consumindo 10/hora (20 na janela de 2h) → esgota em 1h.
    expect(
      calcularNivelEstoque({ estoqueAtual: 10, estoqueMinimo: 1, consumoNaJanela: 20, janelaHoras: 2 }),
    ).toBe("critico");
  });

  it("acima do mínimo mas o ritmo de venda de hoje esgota entre 2h e 4h vira baixo", () => {
    // 10 restantes, consumindo 3.33/hora (20 na janela de 6h) → esgota em ~3h.
    expect(
      calcularNivelEstoque({ estoqueAtual: 10, estoqueMinimo: 1, consumoNaJanela: 20, janelaHoras: 6 }),
    ).toBe("baixo");
  });

  it("ritmo de venda lento o bastante pra durar mais de 4h fica ok", () => {
    expect(
      calcularNivelEstoque({ estoqueAtual: 100, estoqueMinimo: 1, consumoNaJanela: 5, janelaHoras: 24 }),
    ).toBe("ok");
  });

  it("respeita limiares customizados", () => {
    expect(
      calcularNivelEstoque({ estoqueAtual: 10, estoqueMinimo: 1, consumoNaJanela: 10, janelaHoras: 10 }, 5, 12),
    ).toBe("baixo");
  });
});

describe("calcularConsumoDoItem (seção 5.7)", () => {
  it("multiplica cada insumo da ficha técnica pelo fator vendido", () => {
    const resultado = calcularConsumoDoItem(
      [
        { insumoId: 1, quantidade: 100 },
        { insumoId: 2, quantidade: 20 },
      ],
      0.5,
    );
    expect(resultado).toEqual([
      { insumoId: 1, quantidade: 50 },
      { insumoId: 2, quantidade: 10 },
    ]);
  });

  it("ficha técnica vazia devolve consumo vazio", () => {
    expect(calcularConsumoDoItem([], 2)).toEqual([]);
  });
});
