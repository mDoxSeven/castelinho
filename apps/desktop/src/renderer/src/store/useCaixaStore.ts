import { create } from "zustand";
import type { CaixaSessao, MovimentoCaixa, RegistrarMovimentoCaixaInput } from "@castelinho/shared";

interface CaixaState {
  sessao: CaixaSessao | null;
  movimentos: MovimentoCaixa[];
  carregando: boolean;
  erro: string | null;
  carregar: () => Promise<void>;
  abrir: (valorAberturaCentavos: number) => Promise<boolean>;
  registrarMovimento: (input: RegistrarMovimentoCaixaInput) => Promise<boolean>;
  buscarValorEsperado: () => Promise<number | null>;
  fechar: (valorInformadoCentavos: number) => Promise<CaixaSessao | null>;
  limparErro: () => void;
}

export const useCaixaStore = create<CaixaState>((set, get) => ({
  sessao: null,
  movimentos: [],
  carregando: false,
  erro: null,

  async carregar() {
    set({ carregando: true, erro: null });
    try {
      const [sessao, movimentos] = await Promise.all([
        window.castelinho.caixa.buscarAberta(),
        window.castelinho.caixa.listarMovimentos(),
      ]);
      set({ sessao, movimentos });
    } catch {
      set({ erro: "Não foi possível consultar o caixa. Volte ao Atendimento e tente novamente." });
    } finally {
      set({ carregando: false });
    }
  },

  async abrir(valorAberturaCentavos) {
    set({ erro: null });
    const resultado = await window.castelinho.caixa.abrir(valorAberturaCentavos);
    if (!resultado.ok) {
      set({ erro: resultado.mensagem });
      return false;
    }
    await get().carregar();
    return true;
  },

  async registrarMovimento(input) {
    set({ erro: null });
    const resultado = await window.castelinho.caixa.registrarMovimento(input);
    if (!resultado.ok) {
      set({ erro: resultado.mensagem });
      return false;
    }
    await get().carregar();
    return true;
  },

  async buscarValorEsperado() {
    const resultado = await window.castelinho.caixa.valorEsperado();
    if (!resultado.ok) {
      set({ erro: resultado.mensagem });
      return null;
    }
    return resultado.dado;
  },

  async fechar(valorInformadoCentavos) {
    set({ erro: null });
    const resultado = await window.castelinho.caixa.fechar(valorInformadoCentavos);
    if (!resultado.ok) {
      set({ erro: resultado.mensagem });
      return null;
    }
    await get().carregar();
    return resultado.dado;
  },

  limparErro: () => set({ erro: null }),
}));
