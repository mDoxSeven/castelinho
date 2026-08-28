/**
 * Relatório de cancelamentos e descontos por operador (seção 5.8) — junta
 * duas contagens independentes (cancelamento e desconto) numa linha por
 * operador, sem exigir que o operador tenha os dois tipos de ocorrência.
 */

export interface ContagemPorOperador {
  usuarioId: number;
  quantidade: number;
  valorCentavos: number;
}

export interface RelatorioOperador {
  usuarioId: number;
  cancelamentos: number;
  valorCanceladoCentavos: number;
  descontos: number;
  valorDescontoCentavos: number;
}

export function combinarCancelamentosEDescontos(
  cancelamentos: ContagemPorOperador[],
  descontos: ContagemPorOperador[],
): RelatorioOperador[] {
  const cancelamentosPorUsuario = new Map(cancelamentos.map((item) => [item.usuarioId, item]));
  const descontosPorUsuario = new Map(descontos.map((item) => [item.usuarioId, item]));

  const usuarios = new Set<number>([...cancelamentosPorUsuario.keys(), ...descontosPorUsuario.keys()]);

  return [...usuarios]
    .map((usuarioId): RelatorioOperador => {
      const cancelamento = cancelamentosPorUsuario.get(usuarioId);
      const desconto = descontosPorUsuario.get(usuarioId);
      return {
        usuarioId,
        cancelamentos: cancelamento?.quantidade ?? 0,
        valorCanceladoCentavos: cancelamento?.valorCentavos ?? 0,
        descontos: desconto?.quantidade ?? 0,
        valorDescontoCentavos: desconto?.valorCentavos ?? 0,
      };
    })
    .sort((a, b) => b.cancelamentos + b.descontos - (a.cancelamentos + a.descontos));
}
