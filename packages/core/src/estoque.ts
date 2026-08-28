/**
 * Estoque e ficha técnica (seção 5.7): consumo de insumos por venda e alerta
 * de estoque baixo / prestes a acabar considerando o ritmo de venda do dia.
 */

export type NivelEstoque = "ok" | "baixo" | "critico";

/** Sem número oficial na spec — mesmo espírito dos limiares de SLA (tempoPreparo.ts): defaults autorais. */
export const HORAS_CRITICO_PADRAO = 2;
export const HORAS_BAIXO_PADRAO = 4;

export interface StatusInsumoEntrada {
  estoqueAtual: number;
  estoqueMinimo: number;
  /** Quanto já foi consumido na janela observada (últimas N horas), pra estimar o ritmo de hoje. */
  consumoNaJanela: number;
  janelaHoras: number;
}

/**
 * "Baixo" cobre tanto o limiar fixo (estoqueMinimo) quanto a projeção pelo
 * ritmo de venda de hoje — um insumo pode estar acima do mínimo cadastrado e
 * ainda assim acabar em menos de duas horas num dia de pico.
 */
export function calcularNivelEstoque(
  status: StatusInsumoEntrada,
  horasCritico: number = HORAS_CRITICO_PADRAO,
  horasBaixo: number = HORAS_BAIXO_PADRAO,
): NivelEstoque {
  if (status.estoqueAtual <= 0) return "critico";
  if (status.estoqueAtual <= status.estoqueMinimo) return "baixo";

  if (status.consumoNaJanela > 0 && status.janelaHoras > 0) {
    const consumoPorHora = status.consumoNaJanela / status.janelaHoras;
    const horasRestantes = status.estoqueAtual / consumoPorHora;
    if (horasRestantes <= horasCritico) return "critico";
    if (horasRestantes <= horasBaixo) return "baixo";
  }

  return "ok";
}

export interface ItemFichaTecnica {
  insumoId: number;
  quantidade: number;
}

/** Multiplica a ficha técnica de uma entidade pelo fator vendido (fração do sabor numa pizza, quantidade do item etc). */
export function calcularConsumoDoItem(fichaTecnica: ItemFichaTecnica[], fator: number): ItemFichaTecnica[] {
  return fichaTecnica.map((item) => ({ insumoId: item.insumoId, quantidade: item.quantidade * fator }));
}
