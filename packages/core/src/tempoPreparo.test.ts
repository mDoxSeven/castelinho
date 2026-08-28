import { describe, expect, it } from "vitest";
import { calcularTempoPreparoPorEstacao, type ItemComTempoDePreparo } from "./tempoPreparo";

describe("calcularTempoPreparoPorEstacao", () => {
  it("sem itens, nenhuma estação", () => {
    expect(calcularTempoPreparoPorEstacao([])).toEqual([]);
  });

  it("calcula média de minutos por tipo", () => {
    const itens: ItemComTempoDePreparo[] = [
      { tipo: "pizza", minutosDePreparo: 20 },
      { tipo: "pizza", minutosDePreparo: 30 },
    ];
    const resultado = calcularTempoPreparoPorEstacao(itens);
    expect(resultado).toEqual([{ estacao: "pizza", quantidade: 2, mediaMinutos: 25, dentroDoSlaPercentual: 50 }]);
  });

  it("separa por tipo (estação)", () => {
    const itens: ItemComTempoDePreparo[] = [
      { tipo: "pizza", minutosDePreparo: 20 },
      { tipo: "produto", minutosDePreparo: 5 },
    ];
    const resultado = calcularTempoPreparoPorEstacao(itens);
    expect(resultado.find((r) => r.estacao === "pizza")?.mediaMinutos).toBe(20);
    expect(resultado.find((r) => r.estacao === "produto")?.mediaMinutos).toBe(5);
  });

  it("calcula percentual dentro do SLA (<=, não <)", () => {
    const itens: ItemComTempoDePreparo[] = [
      { tipo: "pizza", minutosDePreparo: 25 }, // exatamente no limite = dentro
      { tipo: "pizza", minutosDePreparo: 26 }, // 1 minuto acima = fora
    ];
    const resultado = calcularTempoPreparoPorEstacao(itens);
    expect(resultado[0].dentroDoSlaPercentual).toBe(50);
  });

  it("aceita SLA customizado por tipo", () => {
    const itens: ItemComTempoDePreparo[] = [{ tipo: "bebida", minutosDePreparo: 3 }];
    const resultado = calcularTempoPreparoPorEstacao(itens, { bebida: 2 });
    expect(resultado[0].dentroDoSlaPercentual).toBe(0);
  });

  it("tipo sem SLA configurado nunca conta como fora do prazo", () => {
    const itens: ItemComTempoDePreparo[] = [{ tipo: "desconhecido", minutosDePreparo: 999 }];
    const resultado = calcularTempoPreparoPorEstacao(itens, {});
    expect(resultado[0].dentroDoSlaPercentual).toBe(100);
  });
});
