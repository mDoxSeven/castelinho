/**
 * Tempo médio de preparo por estação e taxa de SLA (seção 5.8). O KDS de
 * hoje é fila única, sem separar por estação de verdade (seção 5.3), então
 * a "estação" aqui é o tipo do item (pizza/produto) — a única divisão que
 * já existe e que corresponde a processos de preparo diferentes.
 */

export const SLA_MINUTOS_POR_TIPO: Record<string, number> = {
  pizza: 25,
  produto: 10,
};

export interface ItemComTempoDePreparo {
  tipo: string;
  minutosDePreparo: number;
}

export interface EstatisticaPreparo {
  estacao: string;
  quantidade: number;
  mediaMinutos: number;
  dentroDoSlaPercentual: number;
}

export function calcularTempoPreparoPorEstacao(
  itens: ItemComTempoDePreparo[],
  slaPorTipo: Record<string, number> = SLA_MINUTOS_POR_TIPO,
): EstatisticaPreparo[] {
  const porTipo = new Map<string, number[]>();
  for (const item of itens) {
    const lista = porTipo.get(item.tipo) ?? [];
    lista.push(item.minutosDePreparo);
    porTipo.set(item.tipo, lista);
  }

  return [...porTipo.entries()].map(([tipo, tempos]) => {
    const soma = tempos.reduce((total, minutos) => total + minutos, 0);
    const sla = slaPorTipo[tipo] ?? Infinity;
    const dentroDoSla = tempos.filter((minutos) => minutos <= sla).length;
    return {
      estacao: tipo,
      quantidade: tempos.length,
      mediaMinutos: Math.round((soma / tempos.length) * 10) / 10,
      dentroDoSlaPercentual: Math.round((dentroDoSla / tempos.length) * 1000) / 10,
    };
  });
}
