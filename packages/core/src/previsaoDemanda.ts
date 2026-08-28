/**
 * Previsão de demanda e pré-produção (seção 6, item 6): quantas pizzas de
 * cada sabor preparar com antecedência, com base no histórico do MESMO dia
 * da semana e horário — `agora` e a janela de horas são sempre injetados
 * (nunca `Date.now()` interno), pra dar pra testar com horários fixos.
 */

export const MINIMO_DIAS_PREVISAO = 2;

export interface OcorrenciaSabor {
  saborId: number;
  /** Dia calendário local (YYYY-MM-DD) — só pra contar quantos dias distintos entraram na amostra. */
  dataIso: string;
}

export interface PrevisaoSabor {
  saborId: number;
  mediaPorDia: number;
  diasComDados: number;
}

/**
 * `ocorrencias` já vem filtrada pelo chamador (mesmo dia da semana, mesma
 * janela de horário) — aqui só agrupa e tira a média, contando os dias
 * distintos como denominador (pra sabor com 0 vendas num dia não inflar a
 * média dos outros).
 */
export function preverDemandaPorSabor(
  ocorrencias: OcorrenciaSabor[],
  minimoDias: number = MINIMO_DIAS_PREVISAO,
): PrevisaoSabor[] {
  const diasDistintos = new Set(ocorrencias.map((o) => o.dataIso));
  const diasComDados = diasDistintos.size;
  if (diasComDados < minimoDias) return [];

  const contagemPorSabor = new Map<number, number>();
  for (const ocorrencia of ocorrencias) {
    contagemPorSabor.set(ocorrencia.saborId, (contagemPorSabor.get(ocorrencia.saborId) ?? 0) + 1);
  }

  return [...contagemPorSabor.entries()]
    .map(([saborId, total]) => ({ saborId, mediaPorDia: total / diasComDados, diasComDados }))
    .sort((a, b) => b.mediaPorDia - a.mediaPorDia);
}
