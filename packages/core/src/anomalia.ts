/**
 * Detecção de anomalia operacional (seção 6, item 8): sinaliza operador cuja
 * contagem de hoje (cancelamentos, descontos, sangrias) destoa muito da
 * média dos outros operadores ativos hoje — desvio de padrão comparado aos
 * pares, já que o sistema não tem como saber em quais dias cada um trabalhou
 * pra montar uma média histórica individual confiável.
 */

export const MULTIPLICADOR_ANOMALIA = 2.5;
export const MINIMO_CONTAGEM_ANOMALIA = 3;

export interface OcorrenciaOperador {
  usuarioId: number;
}

export interface AnomaliaOperador {
  usuarioId: number;
  contagem: number;
  mediaDosOutros: number;
}

export function detectarAnomaliasPorOperador(
  ocorrencias: OcorrenciaOperador[],
  multiplicador: number = MULTIPLICADOR_ANOMALIA,
  minimoContagem: number = MINIMO_CONTAGEM_ANOMALIA,
): AnomaliaOperador[] {
  const contagemPorOperador = new Map<number, number>();
  for (const ocorrencia of ocorrencias) {
    contagemPorOperador.set(ocorrencia.usuarioId, (contagemPorOperador.get(ocorrencia.usuarioId) ?? 0) + 1);
  }

  const operadores = [...contagemPorOperador.entries()];
  if (operadores.length < 2) return [];

  const totalGeral = operadores.reduce((soma, [, contagem]) => soma + contagem, 0);

  const resultado: AnomaliaOperador[] = [];
  for (const [usuarioId, contagem] of operadores) {
    if (contagem < minimoContagem) continue;

    const mediaDosOutros = (totalGeral - contagem) / (operadores.length - 1);
    if (mediaDosOutros === 0 || contagem >= mediaDosOutros * multiplicador) {
      resultado.push({ usuarioId, contagem, mediaDosOutros });
    }
  }

  return resultado.sort((a, b) => b.contagem - a.contagem);
}
