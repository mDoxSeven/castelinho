import { describe, expect, it } from "vitest";
import { calcularPrecoComboSugerido, sugerirCombos, type CestaParaCombo } from "./comboSugerido";

describe("sugerirCombos", () => {
  it("sem histórico, não sugere nada", () => {
    expect(sugerirCombos([])).toEqual([]);
  });

  it("par abaixo do mínimo de ocorrências não aparece", () => {
    const historico: CestaParaCombo[] = Array.from({ length: 4 }, () => ({ chaves: ["pizza", "produto:1"] }));
    expect(sugerirCombos(historico)).toEqual([]);
  });

  it("par com ocorrências suficientes vira sugestão", () => {
    const historico: CestaParaCombo[] = Array.from({ length: 5 }, () => ({ chaves: ["pizza", "produto:1"] }));
    expect(sugerirCombos(historico)).toEqual([{ chaveA: "pizza", chaveB: "produto:1", vezes: 5 }]);
  });

  it("ordena do par mais frequente pro menos frequente", () => {
    const historico: CestaParaCombo[] = [
      ...Array.from({ length: 5 }, () => ({ chaves: ["pizza", "produto:1"] })),
      ...Array.from({ length: 8 }, () => ({ chaves: ["pizza", "produto:2"] })),
    ];
    const resultado = sugerirCombos(historico);
    expect(resultado[0]).toEqual({ chaveA: "pizza", chaveB: "produto:2", vezes: 8 });
    expect(resultado[1]).toEqual({ chaveA: "pizza", chaveB: "produto:1", vezes: 5 });
  });

  it("comanda com 3+ itens diferentes gera todos os pares possíveis", () => {
    const historico: CestaParaCombo[] = Array.from({ length: 5 }, () => ({
      chaves: ["pizza", "produto:1", "produto:2"],
    }));
    const pares = sugerirCombos(historico).map((p) => `${p.chaveA}|${p.chaveB}`);
    expect(pares).toContain("pizza|produto:1");
    expect(pares).toContain("pizza|produto:2");
    expect(pares).toContain("produto:1|produto:2");
  });

  it("item repetido na mesma comanda conta só 1 vez pro par (sem inflar)", () => {
    const historico: CestaParaCombo[] = Array.from({ length: 5 }, () => ({
      chaves: ["pizza", "pizza", "produto:1"],
    }));
    expect(sugerirCombos(historico)).toEqual([{ chaveA: "pizza", chaveB: "produto:1", vezes: 5 }]);
  });

  it("respeita o limite de resultados", () => {
    const historico: CestaParaCombo[] = [
      ...Array.from({ length: 5 }, () => ({ chaves: ["pizza", "produto:1"] })),
      ...Array.from({ length: 5 }, () => ({ chaves: ["pizza", "produto:2"] })),
      ...Array.from({ length: 5 }, () => ({ chaves: ["pizza", "produto:3"] })),
    ];
    expect(sugerirCombos(historico, 5, 2)).toHaveLength(2);
  });
});

describe("calcularPrecoComboSugerido", () => {
  it("aplica 15% de desconto por padrão sobre o preço avulso somado", () => {
    expect(calcularPrecoComboSugerido(10000)).toBe(8500);
  });

  it("aceita desconto customizado", () => {
    expect(calcularPrecoComboSugerido(10000, 10)).toBe(9000);
  });

  it("arredonda pro centavo mais próximo", () => {
    expect(calcularPrecoComboSugerido(999)).toBe(849);
  });
});
