import { describe, expect, it } from "vitest";
import {
  calcularDesconto,
  calcularDivisaoIgual,
  calcularTaxaServico,
  calcularTotalComDescontoETaxa,
  calcularTroco,
  validarSomaPagamentos,
} from "./caixa";

describe("calcularTroco", () => {
  it("calcula o troco corretamente", () => {
    expect(calcularTroco(10000, 6000)).toBe(4000);
  });

  it("sem troco quando o valor recebido é exato", () => {
    expect(calcularTroco(6000, 6000)).toBe(0);
  });

  it("rejeita valor recebido menor que o devido", () => {
    expect(() => calcularTroco(1000, 2000)).toThrow();
  });
});

describe("calcularDesconto", () => {
  it("desconto percentual", () => {
    expect(calcularDesconto(10000, { tipo: "percentual", valor: 10 })).toBe(1000);
  });

  it("desconto em valor fixo", () => {
    expect(calcularDesconto(10000, { tipo: "valor", valor: 1500 })).toBe(1500);
  });

  it("desconto em valor não passa do total (nunca fica negativo)", () => {
    expect(calcularDesconto(1000, { tipo: "valor", valor: 5000 })).toBe(1000);
  });

  it("rejeita percentual fora de 0-100", () => {
    expect(() => calcularDesconto(10000, { tipo: "percentual", valor: 150 })).toThrow();
  });

  it("rejeita valor negativo", () => {
    expect(() => calcularDesconto(10000, { tipo: "valor", valor: -100 })).toThrow();
  });
});

describe("calcularTaxaServico", () => {
  it("10% padrão", () => {
    expect(calcularTaxaServico(10000, 10)).toBe(1000);
  });

  it("arredonda pro centavo mais próximo", () => {
    expect(calcularTaxaServico(999, 10)).toBe(100); // 99.9 -> 100
  });
});

describe("calcularDivisaoIgual", () => {
  it("divide exatamente quando dá redondo", () => {
    expect(calcularDivisaoIgual(10000, 4)).toEqual([2500, 2500, 2500, 2500]);
  });

  it("distribui o resto de centavos pras primeiras pessoas, sem perder nem sobrar centavo", () => {
    const partes = calcularDivisaoIgual(10000, 3); // 3333.33... -> 3334+3333+3333
    expect(partes).toEqual([3334, 3333, 3333]);
    expect(partes.reduce((a, b) => a + b, 0)).toBe(10000);
  });

  it("rejeita número de pessoas inválido", () => {
    expect(() => calcularDivisaoIgual(10000, 0)).toThrow();
    expect(() => calcularDivisaoIgual(10000, -1)).toThrow();
    expect(() => calcularDivisaoIgual(10000, 1.5)).toThrow();
  });
});

describe("validarSomaPagamentos", () => {
  it("aceita quando a soma bate exatamente", () => {
    expect(() =>
      validarSomaPagamentos([{ valorCentavos: 3000 }, { valorCentavos: 3000 }], 6000),
    ).not.toThrow();
  });

  it("rejeita quando a soma não bate (mesmo por 1 centavo)", () => {
    expect(() => validarSomaPagamentos([{ valorCentavos: 5999 }], 6000)).toThrow();
  });

  it("rejeita lista vazia de pagamentos", () => {
    expect(() => validarSomaPagamentos([], 6000)).toThrow();
  });
});

describe("calcularTotalComDescontoETaxa (critério de aceite: taxa recusada)", () => {
  it("sem desconto, taxa recusada: total devido = total original", () => {
    const resultado = calcularTotalComDescontoETaxa(6000, {
      taxaServicoAceita: false,
      taxaServicoPercentual: 10,
    });
    expect(resultado).toEqual({ totalDevidoCentavos: 6000, descontoCentavos: 0, taxaServicoCentavos: 0 });
  });

  it("com taxa aceita: soma 10% ao total", () => {
    const resultado = calcularTotalComDescontoETaxa(6000, {
      taxaServicoAceita: true,
      taxaServicoPercentual: 10,
    });
    expect(resultado).toEqual({ totalDevidoCentavos: 6600, descontoCentavos: 0, taxaServicoCentavos: 600 });
  });

  it("desconto se aplica antes da taxa (taxa incide sobre o valor já descontado)", () => {
    const resultado = calcularTotalComDescontoETaxa(10000, {
      desconto: { tipo: "percentual", valor: 10 }, // -1000 -> base 9000
      taxaServicoAceita: true,
      taxaServicoPercentual: 10, // +900
    });
    expect(resultado).toEqual({ totalDevidoCentavos: 9900, descontoCentavos: 1000, taxaServicoCentavos: 900 });
  });
});
