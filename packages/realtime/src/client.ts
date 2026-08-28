import type { EventoRealtime } from "./events";

export interface ClienteRealtime {
  fechar(): void;
}

export interface ClienteRealtimeHandlers {
  onEvento: (evento: EventoRealtime) => void;
  onConectado?: () => void;
  onDesconectado?: () => void;
}

/**
 * Reconecta sozinho com backoff (1s, 2s, 4s... até 30s) — se o caixa
 * reiniciar ou a rede cair, a TV não pode ficar travada silenciosamente
 * mostrando um estado velho sem avisar (seção 7.2).
 */
export function conectarRealtime(url: string, handlers: ClienteRealtimeHandlers): ClienteRealtime {
  let socket: WebSocket | null = null;
  let tentativa = 0;
  let fechadoPeloUsuario = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  function conectar(): void {
    socket = new WebSocket(url);

    socket.onopen = () => {
      tentativa = 0;
      handlers.onConectado?.();
    };

    socket.onmessage = (mensagem) => {
      try {
        handlers.onEvento(JSON.parse(mensagem.data as string));
      } catch {
        // mensagem que não é o evento esperado — ignora, não derruba a conexão
      }
    };

    socket.onclose = () => {
      handlers.onDesconectado?.();
      if (fechadoPeloUsuario) return;
      const esperaMs = Math.min(30_000, 1000 * 2 ** tentativa);
      tentativa += 1;
      timer = setTimeout(conectar, esperaMs);
    };

    socket.onerror = () => {
      socket?.close();
    };
  }

  conectar();

  return {
    fechar(): void {
      fechadoPeloUsuario = true;
      if (timer) clearTimeout(timer);
      socket?.close();
    },
  };
}
