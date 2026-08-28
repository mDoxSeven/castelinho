import { describe, expect, it } from "vitest";
import {
  calcularPrecoAdicionais,
  calcularPrecoBorda,
  calcularPrecoItemPizza,
  calcularPrecoSabores,
  fracaoIgualPorSabor,
} from "./pricing";

describe("calcularPrecoSabores", () => {
  const calabresa = { saborId: 1, precoCentavos: 4800 }; // R$ 48,00
  const camarao = { saborId: 2, precoCentavos: 6300 }; // R$ 63,00

  it("maior_valor cobra o preço do sabor mais caro", () => {
    expect(calcularPrecoSabores([calabresa, camarao], "maior_valor")).toBe(6300);
  });

  it("media_aritmetica cobra a média entre os sabores", () => {
    expect(calcularPrecoSabores([calabresa, camarao], "media_aritmetica")).toBe(5550);
  });

  it("proporcional cobra a fração igual (1/N) de cada sabor", () => {
    // (4800 * 0.5) + (6300 * 0.5) = 2400 + 3150 = 5550 — com 2 sabores dá igual à média
    expect(calcularPrecoSabores([calabresa, camarao], "proporcional")).toBe(5550);
  });

  it("proporcional com fração igual coincide com a média, mesmo em 3 sabores", () => {
    // Como o sistema sempre divide a pizza em frações iguais (1/N) entre os
    // sabores escolhidos, "proporcional" e "media_aritmetica" são
    // matematicamente a mesma conta hoje. A coluna `item_sabores.fracao` no
    // banco já existe pronta para frações desiguais no futuro (ex.: sabor
    // "principal" valendo mais que os demais) — quando isso existir, as duas
    // políticas passam a divergir de verdade.
    const tradicional = { saborId: 3, precoCentavos: 3900 };
    const precoProporcional = calcularPrecoSabores([calabresa, camarao, tradicional], "proporcional");
    const precoMedia = calcularPrecoSabores([calabresa, camarao, tradicional], "media_aritmetica");
    expect(precoProporcional).toBe(precoMedia);
  });

  it("rejeita pizza sem sabor", () => {
    expect(() => calcularPrecoSabores([], "proporcional")).toThrow();
  });

  it("rejeita mais de 4 sabores", () => {
    const cinco = Array.from({ length: 5 }, (_, i) => ({ saborId: i, precoCentavos: 1000 }));
    expect(() => calcularPrecoSabores(cinco, "proporcional")).toThrow();
  });

  it("aceita pizza de sabor único (preço integral)", () => {
    expect(calcularPrecoSabores([calabresa], "proporcional")).toBe(4800);
    expect(calcularPrecoSabores([calabresa], "maior_valor")).toBe(4800);
    expect(calcularPrecoSabores([calabresa], "media_aritmetica")).toBe(4800);
  });
});

describe("fracaoIgualPorSabor", () => {
  it("divide igualmente entre os sabores", () => {
    expect(fracaoIgualPorSabor(1)).toBe(1);
    expect(fracaoIgualPorSabor(2)).toBe(0.5);
    expect(fracaoIgualPorSabor(4)).toBe(0.25);
  });
});

describe("calcularPrecoBorda", () => {
  it("por_pizza cobra valor único independente do nº de sabores", () => {
    expect(calcularPrecoBorda(1200, 1, "por_pizza")).toBe(1200);
    expect(calcularPrecoBorda(1200, 4, "por_pizza")).toBe(1200);
  });

  it("por_sabor multiplica pelo nº de sabores", () => {
    expect(calcularPrecoBorda(1200, 2, "por_sabor")).toBe(2400);
    expect(calcularPrecoBorda(1200, 4, "por_sabor")).toBe(4800);
  });
});

describe("calcularPrecoAdicionais", () => {
  it("soma preço x quantidade de cada adicional", () => {
    const total = calcularPrecoAdicionais([
      { precoCentavos: 800, quantidade: 1 }, // bacon extra
      { precoCentavos: 700, quantidade: 2 }, // queijo extra x2
    ]);
    expect(total).toBe(800 + 700 * 2);
  });

  it("retorna 0 sem adicionais", () => {
    expect(calcularPrecoAdicionais([])).toBe(0);
  });
});

describe("calcularPrecoItemPizza (cenário do critério de aceite)", () => {
  it("pizza grande meio calabresa / meio portuguesa com borda catupiry, política proporcional", () => {
    const calabresaGrande = { saborId: 1, precoCentavos: 4800 };
    const portuguesaGrande = { saborId: 2, precoCentavos: 4800 };

    const preco = calcularPrecoItemPizza({
      sabores: [calabresaGrande, portuguesaGrande],
      politicaMeioAMeio: "proporcional",
      bordaPrecoCentavos: 1200,
      bordaModo: "por_pizza",
    });

    // (4800*0.5 + 4800*0.5) + 1200 borda = 4800 + 1200
    expect(preco).toBe(6000);
  });

  it("aplica adicionais junto com sabores e borda", () => {
    const preco = calcularPrecoItemPizza({
      sabores: [{ saborId: 1, precoCentavos: 4800 }],
      politicaMeioAMeio: "maior_valor",
      bordaPrecoCentavos: 1200,
      adicionais: [{ precoCentavos: 800, quantidade: 1 }],
    });
    expect(preco).toBe(4800 + 1200 + 800);
  });

  it("sem borda nem adicionais, cobra só o preço dos sabores", () => {
    const preco = calcularPrecoItemPizza({
      sabores: [{ saborId: 1, precoCentavos: 4800 }],
      politicaMeioAMeio: "maior_valor",
    });
    expect(preco).toBe(4800);
  });
});
