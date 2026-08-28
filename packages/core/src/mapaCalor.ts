/**
 * Mapa de calor de movimento (seção 5.8): quantas comandas abriram em cada
 * combinação de dia da semana × hora — sempre devolve as 168 células (7×24),
 * incluindo as vazias, pra grade renderizar direto sem buraco.
 */

export interface OcorrenciaMovimento {
  diaSemana: number;
  hora: number;
}

export interface CelulaMapaCalor {
  diaSemana: number;
  hora: number;
  contagem: number;
}

export function calcularMapaDeCalor(ocorrencias: OcorrenciaMovimento[]): CelulaMapaCalor[] {
  const contagem = new Map<string, number>();
  for (const ocorrencia of ocorrencias) {
    const chave = `${ocorrencia.diaSemana}:${ocorrencia.hora}`;
    contagem.set(chave, (contagem.get(chave) ?? 0) + 1);
  }

  const celulas: CelulaMapaCalor[] = [];
  for (let diaSemana = 0; diaSemana < 7; diaSemana++) {
    for (let hora = 0; hora < 24; hora++) {
      celulas.push({ diaSemana, hora, contagem: contagem.get(`${diaSemana}:${hora}`) ?? 0 });
    }
  }
  return celulas;
}
