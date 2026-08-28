/**
 * Fechamento do dia (seção 5.8): total por forma de pagamento, por canal
 * (salão/retirada/delivery), ticket médio e número de comandas — tudo
 * calculado sobre os pagamentos do dia, não por sessão de caixa (um dia
 * pode ter mais de uma sessão).
 */

export type CanalVenda = "salao" | "retirada" | "delivery";

export interface PagamentoParaFechamento {
  comandaId: number;
  forma: string;
  valorCentavos: number;
  canal: CanalVenda;
}

export interface FechamentoDoDia {
  totalVendidoCentavos: number;
  numeroComandas: number;
  ticketMedioCentavos: number;
  totalPorForma: Array<{ forma: string; totalCentavos: number }>;
  totalPorCanal: Array<{ canal: CanalVenda; totalCentavos: number; numeroComandas: number }>;
}

export function calcularFechamentoDoDia(pagamentos: PagamentoParaFechamento[]): FechamentoDoDia {
  const totalVendidoCentavos = pagamentos.reduce((soma, p) => soma + p.valorCentavos, 0);
  const numeroComandas = new Set(pagamentos.map((p) => p.comandaId)).size;
  const ticketMedioCentavos = numeroComandas > 0 ? Math.round(totalVendidoCentavos / numeroComandas) : 0;

  const porForma = new Map<string, number>();
  for (const pagamento of pagamentos) {
    porForma.set(pagamento.forma, (porForma.get(pagamento.forma) ?? 0) + pagamento.valorCentavos);
  }

  const porCanal = new Map<CanalVenda, { totalCentavos: number; comandas: Set<number> }>();
  for (const pagamento of pagamentos) {
    const atual = porCanal.get(pagamento.canal) ?? { totalCentavos: 0, comandas: new Set<number>() };
    atual.totalCentavos += pagamento.valorCentavos;
    atual.comandas.add(pagamento.comandaId);
    porCanal.set(pagamento.canal, atual);
  }

  return {
    totalVendidoCentavos,
    numeroComandas,
    ticketMedioCentavos,
    totalPorForma: [...porForma.entries()].map(([forma, totalCentavos]) => ({ forma, totalCentavos })),
    totalPorCanal: [...porCanal.entries()].map(([canal, valores]) => ({
      canal,
      totalCentavos: valores.totalCentavos,
      numeroComandas: valores.comandas.size,
    })),
  };
}
