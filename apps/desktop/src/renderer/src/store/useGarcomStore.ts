import { create } from "zustand";
import { conectarRealtime } from "../lib/shared-runtime";

export interface ChamadaGarcom {
  id: string;
  mesaId: number;
  numero: number | null;
  chamadoEm: string;
}

interface GarcomState {
  chamadas: ChamadaGarcom[];
  conectado: boolean;
  iniciar: () => void;
  atender: (id: string) => void;
}

let iniciado = false;

/**
 * Notificação de "chamar garçom" (seção "QR de mesa"): o app do caixa entra
 * na mesma sala de WebSocket que já alimenta o painel de TV, em vez de um
 * canal IPC novo — reaproveita a reconexão com backoff que já existe ali.
 */
export const useGarcomStore = create<GarcomState>((set) => ({
  chamadas: [],
  conectado: false,

  iniciar() {
    if (iniciado) return;
    iniciado = true;

    window.castelinho.configuracoes.buscarServidor().then(({ porta }) => {
      conectarRealtime(`ws://localhost:${porta}/ws`, {
        onConectado: () => set({ conectado: true }),
        onDesconectado: () => set({ conectado: false }),
        onEvento: (evento) => {
          if (evento.tipo !== "garcom.chamado" || evento.mesaId == null) return;
          const mesaId = evento.mesaId;
          const id = `${mesaId}-${evento.emitidoEm}`;

          set((atual) => ({ chamadas: [...atual.chamadas, { id, mesaId, numero: null, chamadoEm: evento.emitidoEm }] }));

          window.castelinho.mesas.listar().then((mesas) => {
            const mesa = mesas.find((m) => m.id === mesaId);
            if (!mesa) return;
            set((atual) => ({
              chamadas: atual.chamadas.map((c) => (c.id === id ? { ...c, numero: mesa.numero } : c)),
            }));
          });
        },
      });
    });
  },

  atender(id) {
    set((atual) => ({ chamadas: atual.chamadas.filter((c) => c.id !== id) }));
  },
}));
