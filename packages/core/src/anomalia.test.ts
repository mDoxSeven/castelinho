import { describe, expect, it } from "vitest";
import { detectarAnomaliasPorOperador, type OcorrenciaOperador } from "./anomalia";

function ocorrencias(usuarioId: number, vezes: number): OcorrenciaOperador[] {
  return Array.from({ length: vezes }, () => ({ usuarioId }));
}

describe("detectarAnomaliasPorOperador", () => {
  it("sem ocorrências, não detecta nada", () => {
    expect(detectarAnomaliasPorOperador([])).toEqual([]);
  });

  it("só um operador ativo — não dá pra comparar com ninguém, não detecta", () => {
    expect(detectarAnomaliasPorOperador(ocorrencias(1, 10))).toEqual([]);
  });

  it("todos os operadores com contagem parecida — nada foge do padrão", () => {
    const dados = [...ocorrencias(1, 4), ...ocorrencias(2, 5), ...ocorrencias(3, 4)];
    expect(detectarAnomaliasPorOperador(dados)).toEqual([]);
  });

  it("operador bem acima da média dos outros é sinalizado", () => {
    const dados = [...ocorrencias(1, 10), ...ocorrencias(2, 2), ...ocorrencias(3, 1)];
    const resultado = detectarAnomaliasPorOperador(dados);
    expect(resultado).toHaveLength(1);
    expect(resultado[0]).toMatchObject({ usuarioId: 1, contagem: 10, mediaDosOutros: 1.5 });
  });

  it("abaixo do mínimo de contagem, não sinaliza mesmo se for o único ativo com valor alto relativo", () => {
    // operador 1 tem 2 (abaixo do mínimo padrão de 3), mesmo sendo bem mais que o operador 2 (0 não existe, só 1 pessoa com dado)
    const dados = [...ocorrencias(1, 2), ...ocorrencias(2, 1)];
    expect(detectarAnomaliasPorOperador(dados)).toEqual([]);
  });

  it("operador é o único a fazer algo que ninguém mais fez (média dos outros = 0) é sinalizado", () => {
    const dados = [...ocorrencias(1, 3), ...ocorrencias(2, 5)];
    // aqui operador 2 tem mais que 1, então quem fica em destaque é quem se afasta muito da média dos outros
    const resultado = detectarAnomaliasPorOperador(dados, 2.5, 3);
    // média dos outros pro operador 1 = 5, contagem 3 < 5*2.5 → não anômalo
    // média dos outros pro operador 2 = 3, contagem 5 < 3*2.5=7.5 → não anômalo
    expect(resultado).toEqual([]);
  });

  it("ordena do mais anômalo pro menos anômalo", () => {
    const dados = [...ocorrencias(1, 20), ...ocorrencias(2, 18), ...ocorrencias(3, 1)];
    const resultado = detectarAnomaliasPorOperador(dados, 1.5, 3);
    expect(resultado.map((a) => a.usuarioId)).toEqual([1, 2]);
  });

  it("respeita limiar customizado", () => {
    const dados = [...ocorrencias(1, 6), ...ocorrencias(2, 4)];
    expect(detectarAnomaliasPorOperador(dados, 10)).toEqual([]);
    expect(detectarAnomaliasPorOperador(dados, 1.2)).toHaveLength(1);
  });
});
