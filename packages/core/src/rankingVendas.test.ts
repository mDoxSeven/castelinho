import { describe, expect, it } from "vitest";
import { calcularCurvaAbc, calcularRanking, type ItemVendido } from "./rankingVendas";

describe("calcularRanking", () => {
  it("sem itens, ranking vazio", () => {
    expect(calcularRanking([])).toEqual([]);
  });

  it("conta quantidade e soma receita por chave", () => {
    const itens: ItemVendido[] = [
      { chave: "Calabresa", receitaCentavos: 5000 },
      { chave: "Calabresa", receitaCentavos: 4500 },
      { chave: "Mussarela", receitaCentavos: 4000 },
    ];
    const ranking = calcularRanking(itens);
    expect(ranking).toEqual([
      { chave: "Calabresa", quantidade: 2, receitaCentavos: 9500 },
      { chave: "Mussarela", quantidade: 1, receitaCentavos: 4000 },
    ]);
  });

  it("ordena por quantidade, não por receita", () => {
    const itens: ItemVendido[] = [
      { chave: "Cara e rara", receitaCentavos: 10000 },
      { chave: "Popular", receitaCentavos: 1000 },
      { chave: "Popular", receitaCentavos: 1000 },
      { chave: "Popular", receitaCentavos: 1000 },
    ];
    const ranking = calcularRanking(itens);
    expect(ranking[0].chave).toBe("Popular");
    expect(ranking[0].quantidade).toBe(3);
  });
});

describe("calcularCurvaAbc", () => {
  it("sem itens, curva vazia", () => {
    expect(calcularCurvaAbc([])).toEqual([]);
  });

  it("classifica o item que concentra até 80% da receita como A", () => {
    const itens: ItemVendido[] = [
      { chave: "Best Seller", receitaCentavos: 8000 },
      { chave: "Pouco Vendido", receitaCentavos: 2000 },
    ];
    const curva = calcularCurvaAbc(itens);
    expect(curva[0]).toMatchObject({ chave: "Best Seller", classe: "A" });
    expect(curva[1]).toMatchObject({ chave: "Pouco Vendido", classe: "C" });
  });

  it("distribui em A, B e C conforme o acumulado", () => {
    // total 100: A=70 (70%), B=20 (90% acumulado), C=10 (100% acumulado)
    const itens: ItemVendido[] = [
      { chave: "A", receitaCentavos: 70 },
      { chave: "B", receitaCentavos: 20 },
      { chave: "C", receitaCentavos: 10 },
    ];
    const curva = calcularCurvaAbc(itens);
    expect(curva.find((i) => i.chave === "A")?.classe).toBe("A");
    expect(curva.find((i) => i.chave === "B")?.classe).toBe("B");
    expect(curva.find((i) => i.chave === "C")?.classe).toBe("C");
  });

  it("percentuais somam corretamente", () => {
    const itens: ItemVendido[] = [
      { chave: "X", receitaCentavos: 3000 },
      { chave: "Y", receitaCentavos: 7000 },
    ];
    const curva = calcularCurvaAbc(itens);
    const ultimo = curva[curva.length - 1];
    expect(ultimo.percentualAcumulado).toBeCloseTo(1, 5);
  });

  it("ordena por receita, do maior pro menor", () => {
    const itens: ItemVendido[] = [
      { chave: "Baixa", receitaCentavos: 100 },
      { chave: "Alta", receitaCentavos: 900 },
    ];
    const curva = calcularCurvaAbc(itens);
    expect(curva[0].chave).toBe("Alta");
  });
});
