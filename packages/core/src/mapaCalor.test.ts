import { describe, expect, it } from "vitest";
import { calcularMapaDeCalor } from "./mapaCalor";

describe("calcularMapaDeCalor", () => {
  it("sem ocorrência nenhuma, devolve as 168 células zeradas", () => {
    const grade = calcularMapaDeCalor([]);
    expect(grade).toHaveLength(7 * 24);
    expect(grade.every((celula) => celula.contagem === 0)).toBe(true);
  });

  it("conta ocorrências na célula certa", () => {
    const grade = calcularMapaDeCalor([
      { diaSemana: 5, hora: 20 },
      { diaSemana: 5, hora: 20 },
      { diaSemana: 5, hora: 20 },
      { diaSemana: 0, hora: 12 },
    ]);
    expect(grade.find((c) => c.diaSemana === 5 && c.hora === 20)?.contagem).toBe(3);
    expect(grade.find((c) => c.diaSemana === 0 && c.hora === 12)?.contagem).toBe(1);
  });

  it("todas as outras células continuam zeradas", () => {
    const grade = calcularMapaDeCalor([{ diaSemana: 3, hora: 19 }]);
    const outras = grade.filter((c) => !(c.diaSemana === 3 && c.hora === 19));
    expect(outras.every((c) => c.contagem === 0)).toBe(true);
  });

  it("cobre os 7 dias e as 24 horas, sem duplicar nem faltar célula", () => {
    const grade = calcularMapaDeCalor([]);
    const chaves = new Set(grade.map((c) => `${c.diaSemana}:${c.hora}`));
    expect(chaves.size).toBe(168);
  });
});
