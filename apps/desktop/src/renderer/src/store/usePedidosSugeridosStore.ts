import { create } from "zustand";
import type { AceitarPedidoSugeridoResultado, PedidoSugerido } from "@castelinho/shared";
import { conectarRealtime } from "../lib/shared-runtime";

interface PedidosSugeridosState {
  pendentes: PedidoSugerido[];
  iniciar: () => void;
  recarregar: () => void;
  aceitar: (pedidoId: number) => Promise<AceitarPedidoSugeridoResultado | null>;
  recusar: (pedidoId: number) => Promise<boolean>;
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
    if (iniciado) return;
    iniciado = true;

    get().recarregar();

    window.castelinho.configuracoes.buscarServidor().then(({ porta }) => {
      conectarRealtime(`ws://localhost:${porta}/ws`, {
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
    });
  },

  recarregar() {
    window.castelinho.pedidosSugeridos.listarPendentes().then((pendentes) => set({ pendentes }));
  },

  async aceitar(pedidoId) {
    const resultado = await window.castelinho.pedidosSugeridos.aceitar(pedidoId);
    get().recarregar();
    return resultado.ok ? resultado.dado : null;
  },

  async recusar(pedidoId) {
    const resultado = await window.castelinho.pedidosSugeridos.recusar(pedidoId);
    get().recarregar();
    return resultado.ok;
  },
}));
