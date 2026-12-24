import { create } from "zustand";
import type { AceitarPedidoSugeridoResultado, PedidoSugerido, Resultado } from "@castelinho/shared";
import { conectarRealtime } from "../lib/shared-runtime";
import { useSessionStore } from "./useSessionStore";

interface PedidosSugeridosState {
  pendentes: PedidoSugerido[];
  iniciar: () => void;
  recarregar: () => void;
  aceitar: (pedidoId: number) => Promise<Resultado<AceitarPedidoSugeridoResultado>>;
  recusar: (pedidoId: number) => Promise<Resultado<void>>;
}

let iniciado = false;

/**
 * Pedido montado pelo cliente no celular (QR da mesa): mesma sala de
 * WebSocket do painel de TV e da chamada de garçom — só reage a
 * `pedido_sugerido.*` e busca a lista completa de novo via IPC (o evento em
 * si só carrega o id, a descrição dos itens vem do banco).
 */
export const usePedidosSugeridosStore = create<PedidosSugeridosState>((set, get) => ({
  pendentes: [],

  iniciar() {
    get().recarregar();
    if (iniciado) return;
    iniciado = true;
    setInterval(() => get().recarregar(), 10_000);

    window.castelinho.configuracoes.buscarServidor().then(({ porta, tokenRealtime }) => {
      conectarRealtime(`ws://localhost:${porta}/ws?token=${encodeURIComponent(tokenRealtime)}`, {
        onConectado: () => get().recarregar(),
        onDesconectado: () => {},
        onEvento: (evento) => {
          if (
            evento.tipo === "pedido_sugerido.criado" ||
            evento.tipo === "pedido_sugerido.aceito" ||
            evento.tipo === "pedido_sugerido.recusado"
          ) {
            get().recarregar();
          }
        },
      });
    }).catch(() => {});
  },

  recarregar() {
    if (!useSessionStore.getState().usuario) return;
    window.castelinho.pedidosSugeridos.listarPendentes().then((pendentes) => set({ pendentes })).catch(() => {});
  },

  async aceitar(pedidoId) {
    const resultado = await window.castelinho.pedidosSugeridos.aceitar(pedidoId);
    get().recarregar();
    return resultado;
  },

  async recusar(pedidoId) {
    const resultado = await window.castelinho.pedidosSugeridos.recusar(pedidoId);
    get().recarregar();
    return resultado;
  },
}));
