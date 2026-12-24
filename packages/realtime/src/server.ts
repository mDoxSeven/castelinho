import type { IncomingMessage, Server as HttpServer } from "node:http";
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
export function criarServidorRealtime(
  httpServer: HttpServer,
  path = "/ws",
  acesso: (request: IncomingMessage) => "detalhado" | "painel" | null = () => "detalhado",
): RealtimeServer {
  const clientes = new Map<WebSocket, "detalhado" | "painel">();
  const wss = new WebSocketServer({
    server: httpServer,
    path,
    maxPayload: 1024,
    verifyClient: ({ req }: { req: IncomingMessage }) => clientes.size < 100 && acesso(req) !== null,
  });

  wss.on("connection", (socket, request) => {
    const perfil = acesso(request);
    if (!perfil) { socket.close(1008); return; }
    clientes.set(socket, perfil);
    socket.on("close", () => clientes.delete(socket));
    socket.on("error", () => clientes.delete(socket));
  });

  function broadcast(tipo: EventoRealtimeTipo, extra: ExtraDoEvento = {}): void {
    const evento: EventoRealtime = { tipo, ...extra, emitidoEm: new Date().toISOString() };
    const payload = JSON.stringify(evento);
    const aviso = JSON.stringify({ tipo: "painel.atualizado", emitidoEm: evento.emitidoEm });
    for (const [cliente, perfil] of clientes) {
      if (cliente.readyState === cliente.OPEN) {
        if (cliente.bufferedAmount > 64 * 1024) cliente.terminate();
        else cliente.send(perfil === "detalhado" ? payload : aviso);
      }
    }
  }

  return {
    broadcast,
    clientesConectados: () => clientes.size,
    fechar: () => wss.close(),
  };
}
