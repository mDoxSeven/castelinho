/**
 * Sugestão de upsell contextual (seção 6, item 3): olha o histórico de
 * comandas com pizza e acha o item (bebida, borda, sobremesa — qualquer
 * "chave" fornecida por quem chama) que mais sai junto, mas ainda não está
 * na comanda atual. Discreta e sempre recusável — só uma sugestão, nunca
 * bloqueia o fechamento.
 */

export const MINIMO_AMOSTRAS_UPSELL = 5;
export const LIMIAR_TAXA_UPSELL = 0.2;

export interface CestaHistorica {
  temPizza: boolean;
  chaves: string[];
}

export interface SugestaoUpsell {
  chave: string;
  taxa: number;
  amostras: number;
}

export function sugerirUpsell(
  historico: CestaHistorica[],
  chavesJaNaComandaAtual: string[],
  minimoAmostras: number = MINIMO_AMOSTRAS_UPSELL,
  limiarTaxa: number = LIMIAR_TAXA_UPSELL,
): SugestaoUpsell | null {
  const comPizza = historico.filter((cesta) => cesta.temPizza);
  if (comPizza.length < minimoAmostras) return null;

  const contagem = new Map<string, number>();
  for (const cesta of comPizza) {
    for (const chave of new Set(cesta.chaves)) {
      contagem.set(chave, (contagem.get(chave) ?? 0) + 1);
    }
  }

  const jaPresentes = new Set(chavesJaNaComandaAtual);
  const candidatos = [...contagem.entries()]
    .filter(([chave]) => !jaPresentes.has(chave))
    .map(([chave, vezes]) => ({ chave, taxa: vezes / comPizza.length, amostras: comPizza.length }))
    .filter((candidato) => candidato.taxa >= limiarTaxa);

  if (candidatos.length === 0) return null;

  candidatos.sort((a, b) => b.taxa - a.taxa);
  return candidatos[0]!;
}
