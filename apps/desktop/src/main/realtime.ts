import type { RealtimeServer } from "@castelinho/realtime";

let instancia: RealtimeServer | null = null;

export function setRealtimeServer(servidor: RealtimeServer): void {
  instancia = servidor;
}

/** Pode ser null antes do Fastify subir, ou se o bind da porta falhar — chamadas viram no-op nesse caso. */
export function broadcastRealtime(
  tipo: Parameters<RealtimeServer["broadcast"]>[0],
  extra?: Parameters<RealtimeServer["broadcast"]>[1],
): void {
  instancia?.broadcast(tipo, extra);
}

/** Quantos clientes (TV, tablets) estão conectados por WebSocket agora — tela de Diagnóstico (seção 7.3). */
export function clientesConectadosRealtime(): number {
  return instancia?.clientesConectados() ?? 0;
}
