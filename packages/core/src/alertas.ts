/**
 * Alerta de comanda esquecida (seção 6, item 7): comanda aberta sem novo
 * lançamento há mais de 40 minutos, ou item pronto não retirado há mais de
 * 10 minutos. `agora` é sempre injetado (nunca `Date.now()` interno) pra dar
 * pra testar com horários fixos.
 */
export const LIMITE_COMANDA_ESQUECIDA_MIN = 40;
export const LIMITE_ITEM_PRONTO_PARADO_MIN = 10;

export function minutosDesde(iso: string, agora: number): number {
  return Math.floor((agora - new Date(iso).getTime()) / 60_000);
}

export function estaComandaEsquecida(
  ultimaAtividadeIso: string,
  agora: number,
  limiteMin: number = LIMITE_COMANDA_ESQUECIDA_MIN,
): boolean {
  return minutosDesde(ultimaAtividadeIso, agora) > limiteMin;
}

export function estaItemProntoParado(
  desdeIso: string,
  agora: number,
  limiteMin: number = LIMITE_ITEM_PRONTO_PARADO_MIN,
): boolean {
  return minutosDesde(desdeIso, agora) > limiteMin;
}
