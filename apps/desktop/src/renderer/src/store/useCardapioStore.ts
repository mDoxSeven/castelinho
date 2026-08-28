import { create } from "zustand";
import type { Cardapio, ConfiguracoesPrecificacao } from "@castelinho/shared";

interface CardapioState {
  cardapio: Cardapio | null;
  precificacao: ConfiguracoesPrecificacao | null;
  carregando: boolean;
  carregar: () => Promise<void>;
  recarregar: () => Promise<void>;
}

async function buscarTudo(): Promise<{ cardapio: Cardapio; precificacao: ConfiguracoesPrecificacao }> {
  const [cardapio, precificacao] = await Promise.all([
    window.castelinho.cardapio.buscar(),
    window.castelinho.configuracoes.buscarPrecificacao(),
  ]);
  return { cardapio, precificacao };
}

/** Cardápio e configuração de preço mudam pouco — carrega uma vez e reaproveita entre telas. */
export const useCardapioStore = create<CardapioState>((set, get) => ({
  cardapio: null,
  precificacao: null,
  carregando: false,

  async carregar() {
    if (get().cardapio || get().carregando) return;
    set({ carregando: true });
    const { cardapio, precificacao } = await buscarTudo();
    set({ cardapio, precificacao, carregando: false });
  },

  /** Ignora o cache — usado depois de editar preço/política pra tela de pedido pegar o valor novo. */
  async recarregar() {
    set({ carregando: true });
    const { cardapio, precificacao } = await buscarTudo();
    set({ cardapio, precificacao, carregando: false });
  },
}));
