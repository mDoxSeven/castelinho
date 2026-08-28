/**
 * Roteirização simples de entrega (seção 6, item 9): agrupa por bairro pra
 * não fazer o entregador ir e voltar na mesma região, saindo primeiro o
 * bairro que tem entrega pronta há mais tempo. O sistema não guarda
 * coordenadas de endereço, então o modo "vizinho mais próximo" citado no
 * enunciado não se aplica aqui — o agrupamento por bairro já cobre o ganho
 * prático de rota pra entrega de bairro.
 */

export interface EntregaPendente {
  comandaId: number;
  bairro: string | null;
  /** epoch ms de quando a entrega ficou pronta pra sair. */
  prontaEm: number;
}

export interface PosicaoRoteirizada {
  comandaId: number;
  posicao: number;
  motivo: string;
}

const SEM_BAIRRO = "__sem_bairro__";

export function roteirizarEntregas(entregas: EntregaPendente[]): PosicaoRoteirizada[] {
  const porBairro = new Map<string, EntregaPendente[]>();
  for (const entrega of entregas) {
    const chave = entrega.bairro ?? SEM_BAIRRO;
    const lista = porBairro.get(chave) ?? [];
    lista.push(entrega);
    porBairro.set(chave, lista);
  }

  const grupos = [...porBairro.values()].map((lista) => {
    const ordenada = [...lista].sort((a, b) => a.prontaEm - b.prontaEm);
    return { entregas: ordenada, primeiraProntaEm: Math.min(...ordenada.map((e) => e.prontaEm)) };
  });
  grupos.sort((a, b) => a.primeiraProntaEm - b.primeiraProntaEm);

  const resultado: PosicaoRoteirizada[] = [];
  let posicao = 1;
  for (const grupo of grupos) {
    for (const entrega of grupo.entregas) {
      const outras = grupo.entregas.length - 1;
      resultado.push({
        comandaId: entrega.comandaId,
        posicao: posicao++,
        motivo:
          outras > 0
            ? `Agrupada com mais ${outras} entrega${outras > 1 ? "s" : ""} de ${entrega.bairro ?? "bairro não informado"}`
            : "Sozinha nessa leva",
      });
    }
  }
  return resultado;
}
