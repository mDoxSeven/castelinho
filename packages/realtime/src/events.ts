/**
 * Eventos de domínio que alimentam a TV (seção 4/6): a UI da TV nunca recebe
 * o estado inteiro pelo socket, só um aviso do que mudou — ela busca o
 * estado atualizado via REST (packages/realtime não sabe nada de HTTP).
 */
export const EVENTOS_REALTIME = [
  "item.lancado",
  "item.status_mudou",
  "comanda.aberta",
  "comanda.fechada",
  "garcom.chamado",
  "pedido_sugerido.criado",
  "pedido_sugerido.aceito",
  "pedido_sugerido.recusado",
] as const;
export type EventoRealtimeTipo = (typeof EVENTOS_REALTIME)[number];

export interface EventoRealtime {
  tipo: EventoRealtimeTipo;
  comandaId?: number;
  itemId?: number;
  mesaId?: number;
  pedidoId?: number;
  emitidoEm: string;
}
