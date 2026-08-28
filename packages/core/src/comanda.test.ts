import { describe, expect, it } from "vitest";
import { calcularTotalComanda, podeCancelarItem } from "./comanda";

describe("calcularTotalComanda", () => {
  it("soma preço x quantidade dos itens ativos", () => {
    const total = calcularTotalComanda([
      { precoUnitarioCentavos: 4800, quantidade: 1, canceladoEm: null },
      { precoUnitarioCentavos: 600, quantidade: 2, canceladoEm: null },
    ]);
    expect(total).toBe(4800 + 600 * 2);
  });

  it("ignora itens cancelados no total", () => {
    const total = calcularTotalComanda([
      { precoUnitarioCentavos: 4800, quantidade: 1, canceladoEm: null },
      { precoUnitarioCentavos: 9999, quantidade: 1, canceladoEm: "2026-08-11T12:00:00.000Z" },
    ]);
    expect(total).toBe(4800);
  });

  it("comanda vazia soma zero", () => {
    expect(calcularTotalComanda([])).toBe(0);
  });
});

describe("podeCancelarItem", () => {
  it("permite cancelar pendente, em preparo ou pronto", () => {
    expect(podeCancelarItem("pendente")).toBe(true);
    expect(podeCancelarItem("em_preparo")).toBe(true);
    expect(podeCancelarItem("pronto")).toBe(true);
  });

  it("não permite cancelar item já entregue", () => {
    expect(podeCancelarItem("entregue")).toBe(false);
  });
});
