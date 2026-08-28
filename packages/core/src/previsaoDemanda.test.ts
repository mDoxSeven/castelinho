import { describe, expect, it } from "vitest";
import { preverDemandaPorSabor, type OcorrenciaSabor } from "./previsaoDemanda";

describe("preverDemandaPorSabor", () => {
  it("sem ocorrências, não prevê nada", () => {
    expect(preverDemandaPorSabor([])).toEqual([]);
  });

  it("abaixo do mínimo de dias distintos, não prevê (pouca amostra)", () => {
    const ocorrencias: OcorrenciaSabor[] = [
      { saborId: 1, dataIso: "2026-01-02" },
      { saborId: 1, dataIso: "2026-01-02" },
    ];
    expect(preverDemandaPorSabor(ocorrencias)).toEqual([]);
  });

  it("calcula a média por dia distinto, não por ocorrência", () => {
    const ocorrencias: OcorrenciaSabor[] = [
      { saborId: 1, dataIso: "2026-01-02" },
      { saborId: 1, dataIso: "2026-01-02" },
      { saborId: 1, dataIso: "2026-01-09" },
      { saborId: 1, dataIso: "2026-01-16" },
    ];
    // 4 vendas em 3 dias distintos = 1.33/dia
    const resultado = preverDemandaPorSabor(ocorrencias);
    expect(resultado).toEqual([{ saborId: 1, mediaPorDia: 4 / 3, diasComDados: 3 }]);
  });

  it("ordena do sabor mais vendido pro menos vendido", () => {
    const ocorrencias: OcorrenciaSabor[] = [
      { saborId: 1, dataIso: "2026-01-02" },
      { saborId: 2, dataIso: "2026-01-02" },
      { saborId: 2, dataIso: "2026-01-02" },
      { saborId: 2, dataIso: "2026-01-09" },
    ];
    const resultado = preverDemandaPorSabor(ocorrencias);
    expect(resultado.map((p) => p.saborId)).toEqual([2, 1]);
  });

  it("dia sem venda de um sabor específico não infla a média dele (denominador é o total de dias)", () => {
    const ocorrencias: OcorrenciaSabor[] = [
      { saborId: 1, dataIso: "2026-01-02" },
      { saborId: 2, dataIso: "2026-01-02" },
      // dia 2026-01-09: só sabor 2 vendeu, sabor 1 não apareceu
      { saborId: 2, dataIso: "2026-01-09" },
    ];
    const resultado = preverDemandaPorSabor(ocorrencias);
    const sabor1 = resultado.find((p) => p.saborId === 1)!;
    const sabor2 = resultado.find((p) => p.saborId === 2)!;
    expect(sabor1.mediaPorDia).toBe(0.5); // 1 venda em 2 dias distintos
    expect(sabor2.mediaPorDia).toBe(1); // 2 vendas em 2 dias distintos
    expect(sabor1.diasComDados).toBe(2);
  });

  it("respeita o mínimo de dias customizado", () => {
    const ocorrencias: OcorrenciaSabor[] = [
      { saborId: 1, dataIso: "2026-01-02" },
      { saborId: 1, dataIso: "2026-01-09" },
    ];
    expect(preverDemandaPorSabor(ocorrencias, 3)).toEqual([]);
    expect(preverDemandaPorSabor(ocorrencias, 2)).toHaveLength(1);
  });
});
