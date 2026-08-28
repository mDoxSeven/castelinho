import { describe, expect, it } from "vitest";
import { estaComandaEsquecida, estaItemProntoParado, minutosDesde } from "./alertas";

const AGORA = new Date("2026-01-10T20:00:00.000Z").getTime();

function haMinutos(minutos: number): string {
  return new Date(AGORA - minutos * 60_000).toISOString();
}

describe("minutosDesde", () => {
  it("calcula minutos inteiros arredondando pra baixo", () => {
    expect(minutosDesde(haMinutos(5), AGORA)).toBe(5);
    expect(minutosDesde(new Date(AGORA - 90_000).toISOString(), AGORA)).toBe(1); // 1.5 min -> 1
  });
});

describe("estaComandaEsquecida", () => {
  it("acusa depois de mais de 40 minutos sem atividade", () => {
    expect(estaComandaEsquecida(haMinutos(41), AGORA)).toBe(true);
  });

  it("não acusa com exatamente 40 minutos ou menos", () => {
    expect(estaComandaEsquecida(haMinutos(40), AGORA)).toBe(false);
    expect(estaComandaEsquecida(haMinutos(10), AGORA)).toBe(false);
  });

  it("aceita um limite customizado", () => {
    expect(estaComandaEsquecida(haMinutos(20), AGORA, 15)).toBe(true);
    expect(estaComandaEsquecida(haMinutos(10), AGORA, 15)).toBe(false);
  });
});

describe("estaItemProntoParado", () => {
  it("acusa item pronto há mais de 10 minutos", () => {
    expect(estaItemProntoParado(haMinutos(11), AGORA)).toBe(true);
  });

  it("não acusa dentro dos 10 minutos", () => {
    expect(estaItemProntoParado(haMinutos(9), AGORA)).toBe(false);
  });
});
