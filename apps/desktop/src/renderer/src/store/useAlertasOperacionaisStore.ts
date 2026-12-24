import { create } from "zustand";
import type { AlertasOperacionais } from "@castelinho/shared";
import { useSessionStore } from "./useSessionStore";

interface AlertasOperacionaisState {
  alertas: AlertasOperacionais;
  iniciar: () => void;
  recarregar: () => void;
}

let iniciado = false;
const INTERVALO_MS = 60_000;

/**
 * Comanda esquecida / item pronto parado (seção 6, item 7) não tem evento de
 * realtime que os dispare — é só o tempo passando — então aqui é polling
 * simples a cada minuto, sem depender de WebSocket.
 */
export const useAlertasOperacionaisStore = create<AlertasOperacionaisState>((set, get) => ({
  alertas: { comandasEsquecidas: [], itensProntosParados: [], impressoesFalhas: [], anomalias: [], estoqueBaixo: [] },

  iniciar() {
    get().recarregar();
    if (iniciado) return;
    iniciado = true;

    setInterval(() => get().recarregar(), INTERVALO_MS);
  },

  recarregar() {
    if (!useSessionStore.getState().usuario) return;
    window.castelinho.alertas.buscarOperacionais().then((alertas) => set({ alertas })).catch(() => {});
  },
}));
