/**
 * Fila do forno (seção 3): o gargalo real da pizzaria. Item 1 estima quando
 * cada pizza fica pronta simulando as fornadas em ordem de chegada; item 2
 * sugere quais pizzas assar juntas. As duas funções são independentes —
 * a estimativa de tempo não depende da sugestão de fornada ser seguida.
 */

export const MINUTOS_TOLERANCIA_FORNADA = 5;

export type PorteForno = "pequena" | "media" | "grande";

const LIMITE_FATIAS_PEQUENA = 6;
const LIMITE_FATIAS_MEDIA = 9;

/** `fatias` é o proxy de tamanho já existente no cadastro de tamanhos — sem precisar de campo novo. */
export function classificarPorte(fatias: number | null): PorteForno {
  if (fatias == null) return "media";
  if (fatias <= LIMITE_FATIAS_PEQUENA) return "pequena";
  if (fatias <= LIMITE_FATIAS_MEDIA) return "media";
  return "grande";
}

export interface PizzaEmFila {
  itemId: number;
  porte: PorteForno;
  /** epoch ms de quando o item entrou na fila (created_at do item). */
  entrouEm: number;
}

export interface ConfigForno {
  /** Quantas pizzas o forno assa ao mesmo tempo. */
  capacidadeForno: number;
  tempoMinutosPorPorte: Record<PorteForno, number>;
}

export const CONFIG_FORNO_PADRAO: ConfigForno = {
  capacidadeForno: 6,
  tempoMinutosPorPorte: { pequena: 10, media: 13, grande: 17 },
};

export interface EstimativaForno {
  itemId: number;
  loteIndex: number;
  minutosEstimados: number;
}

/**
 * Simula o forno assando em lotes de até `capacidadeForno`, na ordem de
 * chegada (FIFO) — cada lote leva o tempo do porte mais lento entre as
 * pizzas dele, e o tempo acumula lote após lote. Chamar de novo a cada
 * mudança na fila dá a recalculação "ao vivo" pedida no item 1.
 */
export function estimarTemposDePreparo(
  filaOrdenada: PizzaEmFila[],
  config: ConfigForno = CONFIG_FORNO_PADRAO,
): EstimativaForno[] {
  const resultado: EstimativaForno[] = [];
  let tempoAcumuladoMin = 0;
  let loteIndex = 0;

  for (let inicio = 0; inicio < filaOrdenada.length; inicio += config.capacidadeForno) {
    const lote = filaOrdenada.slice(inicio, inicio + config.capacidadeForno);
    const tempoLoteMin = Math.max(...lote.map((p) => config.tempoMinutosPorPorte[p.porte]));
    tempoAcumuladoMin += tempoLoteMin;
    for (const pizza of lote) {
      resultado.push({ itemId: pizza.itemId, loteIndex, minutosEstimados: tempoAcumuladoMin });
    }
    loteIndex++;
  }

  return resultado;
}

export interface FornadaSugerida {
  porte: PorteForno;
  itens: number[];
}

/**
 * Agrupa pizzas do mesmo porte que estejam próximas na fila, respeitando a
 * ordem de chegada com tolerância de `toleranciaMinutos` (seção 6, item 2):
 * uma pizza só entra no lote de quem chegou antes se a diferença de chegada
 * ainda estiver dentro da tolerância — senão o lote fecha e ela abre um novo,
 * pra não segurar quem já está esperando.
 */
export function sugerirFornadas(
  filaOrdenada: PizzaEmFila[],
  capacidadeForno: number = CONFIG_FORNO_PADRAO.capacidadeForno,
  toleranciaMinutos: number = MINUTOS_TOLERANCIA_FORNADA,
): FornadaSugerida[] {
  const toleranciaMs = toleranciaMinutos * 60_000;
  const porPorte = new Map<PorteForno, PizzaEmFila[]>();
  for (const pizza of filaOrdenada) {
    const lista = porPorte.get(pizza.porte) ?? [];
    lista.push(pizza);
    porPorte.set(pizza.porte, lista);
  }

  const fornadas: FornadaSugerida[] = [];
  for (const [porte, pizzas] of porPorte) {
    let loteAtual: PizzaEmFila[] = [];
    for (const pizza of pizzas) {
      const primeiroDoLote = loteAtual[0];
      const cabeNoLote =
        primeiroDoLote != null &&
        pizza.entrouEm - primeiroDoLote.entrouEm <= toleranciaMs &&
        loteAtual.length < capacidadeForno;
      if (cabeNoLote) {
        loteAtual.push(pizza);
      } else {
        if (loteAtual.length > 0) fornadas.push({ porte, itens: loteAtual.map((p) => p.itemId) });
        loteAtual = [pizza];
      }
    }
    if (loteAtual.length > 0) fornadas.push({ porte, itens: loteAtual.map((p) => p.itemId) });
  }

  return fornadas;
}
