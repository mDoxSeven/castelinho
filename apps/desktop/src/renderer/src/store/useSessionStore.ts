import { create } from "zustand";
import type { Usuario } from "@castelinho/shared";

interface SessionState {
  usuario: Usuario | null;
  carregando: boolean;
  erro: string | null;
  precisaTrocarPin: boolean;
  login: (pin: string, novoPin?: string) => Promise<boolean>;
  logout: () => Promise<void>;
  restaurarSessao: () => Promise<void>;
}

export const useSessionStore = create<SessionState>((set) => ({
  usuario: null,
  carregando: false,
  erro: null,
  precisaTrocarPin: false,

  async login(pin, novoPin) {
    set({ carregando: true, erro: null });
    try {
      const resultado = await window.castelinho.auth.login(pin, novoPin);
      if (resultado.ok && resultado.usuario) {
        set({ usuario: resultado.usuario, precisaTrocarPin: false, erro: null });
        return true;
      }
      set({
        precisaTrocarPin: resultado.precisaTrocarPin ?? false,
        erro: resultado.mensagem ?? (resultado.precisaTrocarPin ? null : "Não foi possível entrar."),
      });
    } catch {
      set({ erro: "Não foi possível entrar. Tente novamente." });
    } finally {
      set({ carregando: false });
    }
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
