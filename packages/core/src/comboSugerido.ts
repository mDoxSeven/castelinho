/**
 * Sugestão de preço de combo (seção 6, item 10): aponta pares de itens
 * vendidos juntos com frequência que ainda não viraram combo formal — o
 * sistema não tem cadastro de combo nem custo de ingrediente, então em vez
 * de inventar uma "margem" o cálculo fica só com números reais: preço avulso
 * somado (histórico) vs. preço sugerido com desconto de bundle.
 */

export const MINIMO_OCORRENCIAS_COMBO = 5;
export const DESCONTO_SUGERIDO_COMBO_PERCENTUAL = 15;

export interface CestaParaCombo {
  chaves: string[];
}

export interface ParSugerido {
  chaveA: string;
  chaveB: string;
  vezes: number;
}

export function sugerirCombos(
  historico: CestaParaCombo[],
  minimoOcorrencias: number = MINIMO_OCORRENCIAS_COMBO,
  limite = 5,
): ParSugerido[] {
  const contagem = new Map<string, number>();

  for (const cesta of historico) {
    const chavesUnicas = [...new Set(cesta.chaves)].sort();
    for (let i = 0; i < chavesUnicas.length; i++) {
      for (let j = i + 1; j < chavesUnicas.length; j++) {
        const par = `${chavesUnicas[i]}|${chavesUnicas[j]}`;
        contagem.set(par, (contagem.get(par) ?? 0) + 1);
      }
    }
  }

  return [...contagem.entries()]
    .filter(([, vezes]) => vezes >= minimoOcorrencias)
    .map(([par, vezes]) => {
      const [chaveA, chaveB] = par.split("|") as [string, string];
      return { chaveA, chaveB, vezes };
    })
    .sort((a, b) => b.vezes - a.vezes)
    .slice(0, limite);
}

/** Preço sugerido pro combo: soma avulsa menos um desconto padrão de bundle — nunca um número inventado de "margem". */
export function calcularPrecoComboSugerido(
  precoAvulsoSomadoCentavos: number,
  descontoPercentual: number = DESCONTO_SUGERIDO_COMBO_PERCENTUAL,
): number {
  return Math.round((precoAvulsoSomadoCentavos * (100 - descontoPercentual)) / 100);
}
