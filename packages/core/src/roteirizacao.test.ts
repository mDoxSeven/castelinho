import { describe, expect, it } from "vitest";
import { roteirizarEntregas, type EntregaPendente } from "./roteirizacao";

describe("roteirizarEntregas", () => {
  it("entrega sozinha sai na posição 1, sem agrupamento", () => {
    const entregas: EntregaPendente[] = [{ comandaId: 1, bairro: "Centro", prontaEm: 0 }];
    expect(roteirizarEntregas(entregas)).toEqual([
      { comandaId: 1, posicao: 1, motivo: "Sozinha nessa leva" },
    ]);
  });

  it("agrupa entregas do mesmo bairro juntas, uma atrás da outra", () => {
    const entregas: EntregaPendente[] = [
      { comandaId: 1, bairro: "Centro", prontaEm: 0 },
      { comandaId: 2, bairro: "Centro", prontaEm: 1000 },
    ];
    const rota = roteirizarEntregas(entregas);
    expect(rota.map((r) => r.comandaId)).toEqual([1, 2]);
    expect(rota[0].motivo).toContain("Agrupada com mais 1 entrega de Centro");
  });

  it("bairro que ficou pronto primeiro sai na frente", () => {
    const entregas: EntregaPendente[] = [
      { comandaId: 1, bairro: "Bairro B", prontaEm: 5000 },
      { comandaId: 2, bairro: "Bairro A", prontaEm: 1000 },
    ];
    const rota = roteirizarEntregas(entregas);
    expect(rota.map((r) => r.comandaId)).toEqual([2, 1]);
  });

  it("dentro do mesmo bairro, ordena por quem ficou pronto primeiro", () => {
    const entregas: EntregaPendente[] = [
      { comandaId: 1, bairro: "Centro", prontaEm: 9000 },
      { comandaId: 2, bairro: "Centro", prontaEm: 1000 },
      { comandaId: 3, bairro: "Centro", prontaEm: 5000 },
    ];
    const rota = roteirizarEntregas(entregas);
    expect(rota.map((r) => r.comandaId)).toEqual([2, 3, 1]);
  });

  it("entrega sem bairro cadastrado não quebra e vira seu próprio grupo", () => {
    const entregas: EntregaPendente[] = [
      { comandaId: 1, bairro: null, prontaEm: 0 },
      { comandaId: 2, bairro: "Centro", prontaEm: 1000 },
    ];
    const rota = roteirizarEntregas(entregas);
    expect(rota).toHaveLength(2);
    expect(rota.find((r) => r.comandaId === 1)?.motivo).toBe("Sozinha nessa leva");
  });

  it("fila vazia não gera rota nenhuma", () => {
    expect(roteirizarEntregas([])).toEqual([]);
  });
});
