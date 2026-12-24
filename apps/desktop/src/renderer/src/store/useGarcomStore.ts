import { useComandaStore } from "./useComandaStore";
import { create } from "zustand";
import { conectarRealtime } from "../lib/shared-runtime";
import { useSessionStore } from "./useSessionStore";

export interface ChamadaGarcom {
  id: string;
  mesaId: number;
  comandaId?: number;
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

    window.castelinho.configuracoes.buscarServidor().then(({ porta, tokenRealtime }) => {
      conectarRealtime(`ws://localhost:${porta}/ws?token=${encodeURIComponent(tokenRealtime)}`, {
        onConectado: () => set({ conectado: true }),
        onDesconectado: () => set({ conectado: false }),
        onEvento: (evento) => {
          if(!useSessionStore.getState().usuario)return;
          if(evento.comandaId!=null&&['item.lancado','item.cancelado','item.status_mudou','garcom.pedido_lancado'].includes(evento.tipo)){
            const id=evento.comandaId;if(useComandaStore.getState().comanda?.id===id)void window.castelinho.comandas.buscarComItens(id).then(comanda=>{if(useComandaStore.getState().comanda?.id===id)useComandaStore.setState({comanda});}).catch(()=>{});
          }
          if(evento.tipo!=='garcom.chamado'&&evento.tipo!=='garcom.pedido_lancado')return;
          if(evento.mesaId==null)return;
          const mesaId = evento.mesaId;
          const id = `${evento.tipo}-${mesaId}-${evento.emitidoEm}`;

          set((atual) => ({ chamadas: [...atual.chamadas, { id, mesaId, comandaId: evento.tipo === "garcom.pedido_lancado" ? evento.comandaId : undefined, numero: null, chamadoEm: evento.emitidoEm }] }));

          window.castelinho.mesas.listar().then((mesas) => {
            const mesa = mesas.find((m) => m.id === mesaId);
            if (!mesa) return;
            set((atual) => ({
              chamadas: atual.chamadas.map((c) => (c.id === id ? { ...c, numero: mesa.numero } : c)),
            }));
          }).catch(() => {});
        },
      });
    }).catch(() => {});
  },

  atender(id) {
    set((atual) => ({ chamadas: atual.chamadas.filter((c) => c.id !== id) }));
  },
}));
