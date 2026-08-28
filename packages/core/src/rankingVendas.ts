/**
 * Ranking de sabores e curva ABC de produtos (seção 5.8) — duas leituras do
 * mesmo tipo de dado bruto (itens vendidos com sua receita), uma ordenando
 * por quantidade, outra classificando por contribuição acumulada de receita.
 */

export interface ItemVendido {
  chave: string;
  receitaCentavos: number;
  /** Quantas unidades esse registro representa — default 1 (ex.: uma aparição de sabor numa pizza). */
  quantidade?: number;
}

export interface RankingItem {
  chave: string;
  quantidade: number;
  receitaCentavos: number;
}

/** Ordena por quantidade vendida (o "sabor mais pedido"), não por receita. */
export function calcularRanking(itens: ItemVendido[]): RankingItem[] {
  const contagem = new Map<string, { quantidade: number; receitaCentavos: number }>();
  for (const item of itens) {
    const atual = contagem.get(item.chave) ?? { quantidade: 0, receitaCentavos: 0 };
    atual.quantidade += item.quantidade ?? 1;
    atual.receitaCentavos += item.receitaCentavos;
    contagem.set(item.chave, atual);
  }
  return [...contagem.entries()]
    .map(([chave, valores]) => ({ chave, ...valores }))
    .sort((a, b) => b.quantidade - a.quantidade);
}

export type ClasseAbc = "A" | "B" | "C";

export interface ItemComClasseAbc {
  chave: string;
  quantidade: number;
  receitaCentavos: number;
  percentualReceita: number;
  percentualAcumulado: number;
  classe: ClasseAbc;
}

const LIMIAR_CLASSE_A = 0.8;
const LIMIAR_CLASSE_B = 0.95;

/**
 * Curva ABC clássica: ordena por receita, acumula, e classifica — A até 80%
 * da receita acumulada, B até 95%, C o resto. Poucos itens costumam
 * concentrar a maior parte da receita (classe A), é isso que a curva mostra.
 */
export function calcularCurvaAbc(itens: ItemVendido[]): ItemComClasseAbc[] {
  const ranking = calcularRanking(itens).sort((a, b) => b.receitaCentavos - a.receitaCentavos);
  const totalReceita = ranking.reduce((soma, item) => soma + item.receitaCentavos, 0);
  if (totalReceita === 0) return [];

  let acumulado = 0;
  return ranking.map((item) => {
    acumulado += item.receitaCentavos;
    const percentualAcumulado = acumulado / totalReceita;
    const classe: ClasseAbc =
      percentualAcumulado <= LIMIAR_CLASSE_A ? "A" : percentualAcumulado <= LIMIAR_CLASSE_B ? "B" : "C";
    return {
      chave: item.chave,
      quantidade: item.quantidade,
      receitaCentavos: item.receitaCentavos,
      percentualReceita: item.receitaCentavos / totalReceita,
      percentualAcumulado,
      classe,
    };
  });
}
