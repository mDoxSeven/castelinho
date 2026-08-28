import { create } from "zustand";
import type { Usuario } from "@castelinho/shared";

interface SessionState {
  usuario: Usuario | null;
  carregando: boolean;
  erro: string | null;
  login: (pin: string) => Promise<boolean>;
  logout: () => Promise<void>;
  restaurarSessao: () => Promise<void>;
}

export const useSessionStore = create<SessionState>((set) => ({
  usuario: null,
  carregando: false,
  erro: null,

  async login(pin) {
    set({ carregando: true, erro: null });
    const resultado = await window.castelinho.auth.login(pin);
    if (resultado.ok && resultado.usuario) {
      set({ usuario: resultado.usuario, carregando: false, erro: null });
      return true;
    }
    set({ carregando: false, erro: resultado.mensagem ?? "Não foi possível entrar." });
    return false;
  },

  async logout() {
    await window.castelinho.auth.logout();
    set({ usuario: null });
  },

  async restaurarSessao() {
    const usuario = await window.castelinho.auth.sessaoAtual();
    if (usuario) set({ usuario });
  },
}));
