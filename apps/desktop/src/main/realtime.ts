import type { RealtimeServer } from "@castelinho/realtime";
import { randomBytes, timingSafeEqual } from "node:crypto";

export const tokenRealtimeDesktop = randomBytes(32).toString("hex");

export function tokenRealtimeDesktopValido(token: string | null): boolean {
  return token !== null && /^[a-f0-9]{64}$/.test(token) &&
    timingSafeEqual(Buffer.from(token, "hex"), Buffer.from(tokenRealtimeDesktop, "hex"));
}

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
