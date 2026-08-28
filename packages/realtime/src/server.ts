import type { Server as HttpServer } from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import type { EventoRealtime, EventoRealtimeTipo } from "./events";

type ExtraDoEvento = Omit<EventoRealtime, "tipo" | "emitidoEm">;

export interface RealtimeServer {
  broadcast(tipo: EventoRealtimeTipo, extra?: ExtraDoEvento): void;
  clientesConectados(): number;
  fechar(): void;
}

/**
 * Sobe o WS na MESMA porta do Fastify (compartilha o `http.Server`
 * subjacente) — não abre uma porta nova, então TV/tablet só precisam saber
 * o IP:porta do caixa uma vez (seção 7.3).
 */
export function criarServidorRealtime(httpServer: HttpServer, path = "/ws"): RealtimeServer {
  const wss = new WebSocketServer({ server: httpServer, path });
  const clientes = new Set<WebSocket>();

  wss.on("connection", (socket) => {
    clientes.add(socket);
    socket.on("close", () => clientes.delete(socket));
    socket.on("error", () => clientes.delete(socket));
  });

  function broadcast(tipo: EventoRealtimeTipo, extra: ExtraDoEvento = {}): void {
    const evento: EventoRealtime = { tipo, ...extra, emitidoEm: new Date().toISOString() };
    const payload = JSON.stringify(evento);
    for (const cliente of clientes) {
      if (cliente.readyState === cliente.OPEN) {
        cliente.send(payload);
      }
    }
  }

  return {
    broadcast,
    clientesConectados: () => clientes.size,
    fechar: () => wss.close(),
  };
}
