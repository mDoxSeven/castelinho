import { describe, expect, it } from "vitest";
import { formatCentavos, reaisParaCentavos } from "./currency";

describe("formatCentavos", () => {
  it("formata centavos como moeda brasileira", () => {
    expect(formatCentavos(4590)).toBe("R$ 45,90");
    expect(formatCentavos(0)).toBe("R$ 0,00");
    expect(formatCentavos(100000)).toBe("R$ 1.000,00");
  });
});

describe("reaisParaCentavos", () => {
  it("converte números e strings com vírgula ou ponto para centavos", () => {
    expect(reaisParaCentavos(45.9)).toBe(4590);
    expect(reaisParaCentavos("45,90")).toBe(4590);
    expect(reaisParaCentavos("45.90")).toBe(4590);
  });

  it("rejeita valores inválidos", () => {
    expect(() => reaisParaCentavos("abc")).toThrow();
  });
});
