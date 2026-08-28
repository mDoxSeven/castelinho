import { create } from "zustand";
import type {
  ComandaComItens,
  ComandaTipo,
  NovoItemPizzaInput,
  NovoItemProdutoInput,
} from "@castelinho/shared";

type PendenteDuplicado =
  | { tipo: "pizza"; input: Omit<NovoItemPizzaInput, "comandaId"> }
  | { tipo: "produto"; input: Omit<NovoItemProdutoInput, "comandaId"> };

interface ComandaState {
  comanda: ComandaComItens | null;
  carregando: boolean;
  erro: string | null;
  /** Item igual foi lançado há menos de 3 minutos (seção 6, item 5) — aguardando o operador confirmar ou cancelar. */
  pendenteDuplicado: PendenteDuplicado | null;
  carregar: (comandaId: number) => Promise<void>;
  abrirParaMesa: (mesaId: number) => Promise<number | null>;
  abrirNova: (tipo: Exclude<ComandaTipo, "mesa">) => Promise<number | null>;
  abrirDelivery: (clienteId: number, enderecoId: number) => Promise<number | null>;
  adicionarPizza: (input: Omit<NovoItemPizzaInput, "comandaId">) => Promise<boolean>;
  adicionarProduto: (input: Omit<NovoItemProdutoInput, "comandaId">) => Promise<boolean>;
  confirmarPendenteDuplicado: () => Promise<boolean>;
  cancelarPendenteDuplicado: () => void;
  cancelarItem: (itemId: number, motivo: string) => Promise<boolean>;
  limparErro: () => void;
  limpar: () => void;
}

export const useComandaStore = create<ComandaState>((set, get) => ({
  comanda: null,
  carregando: false,
  erro: null,
  pendenteDuplicado: null,

  async carregar(comandaId) {
    set({ carregando: true, erro: null });
    const comanda = await window.castelinho.comandas.buscarComItens(comandaId);
    set({ comanda, carregando: false });
  },

  async abrirParaMesa(mesaId) {
    set({ carregando: true, erro: null });

    const existente = await window.castelinho.comandas.buscarAbertaPorMesa(mesaId);
    if (existente) {
      await get().carregar(existente.id);
      return existente.id;
    }

    const resultado = await window.castelinho.comandas.abrir({ tipo: "mesa", mesaId });
    if (!resultado.ok) {
      set({ carregando: false, erro: resultado.mensagem });
      return null;
    }
    await get().carregar(resultado.dado.id);
    return resultado.dado.id;
  },

  async abrirNova(tipo) {
    set({ carregando: true, erro: null });
    const resultado = await window.castelinho.comandas.abrir({ tipo });
    if (!resultado.ok) {
      set({ carregando: false, erro: resultado.mensagem });
      return null;
    }
    await get().carregar(resultado.dado.id);
    return resultado.dado.id;
  },

  async abrirDelivery(clienteId, enderecoId) {
    set({ carregando: true, erro: null });
    const resultado = await window.castelinho.comandas.abrir({ tipo: "delivery", clienteId, enderecoId });
    if (!resultado.ok) {
      set({ carregando: false, erro: resultado.mensagem });
      return null;
    }
    await get().carregar(resultado.dado.id);
    return resultado.dado.id;
  },

  async adicionarPizza(input) {
    const comandaId = get().comanda?.id;
    if (!comandaId) return false;

    const duplicado = await window.castelinho.comandas.verificarDuplicado({
      comandaId,
      tipo: "pizza",
      tamanhoId: input.tamanhoId,
      saborIds: input.saborIds,
      bordaId: input.bordaId,
      adicionalIds: input.adicionalIds,
    });
    if (duplicado) {
      set({ pendenteDuplicado: { tipo: "pizza", input } });
      return false;
    }

    const resultado = await window.castelinho.comandas.adicionarItemPizza({ ...input, comandaId });
    if (!resultado.ok) {
      set({ erro: resultado.mensagem });
      return false;
    }
    set({ erro: null });
    await get().carregar(comandaId);
    return true;
  },

  async adicionarProduto(input) {
    const comandaId = get().comanda?.id;
    if (!comandaId) return false;

    const duplicado = await window.castelinho.comandas.verificarDuplicado({
      comandaId,
      tipo: "produto",
      tamanhoId: input.tamanhoId,
      produtoId: input.produtoId,
      adicionalIds: input.adicionalIds,
    });
    if (duplicado) {
      set({ pendenteDuplicado: { tipo: "produto", input } });
      return false;
    }

    const resultado = await window.castelinho.comandas.adicionarItemProduto({ ...input, comandaId });
    if (!resultado.ok) {
      set({ erro: resultado.mensagem });
      return false;
    }
    set({ erro: null });
    await get().carregar(comandaId);
    return true;
  },

  async confirmarPendenteDuplicado() {
    const pendente = get().pendenteDuplicado;
    const comandaId = get().comanda?.id;
    if (!pendente || !comandaId) return false;

    set({ pendenteDuplicado: null });
    const resultado =
      pendente.tipo === "pizza"
        ? await window.castelinho.comandas.adicionarItemPizza({ ...pendente.input, comandaId })
        : await window.castelinho.comandas.adicionarItemProduto({ ...pendente.input, comandaId });
    if (!resultado.ok) {
      set({ erro: resultado.mensagem });
      return false;
    }
    set({ erro: null });
    await get().carregar(comandaId);
    return true;
  },

  cancelarPendenteDuplicado: () => set({ pendenteDuplicado: null }),

  async cancelarItem(itemId, motivo) {
    const resultado = await window.castelinho.comandas.cancelarItem(itemId, motivo);
    if (!resultado.ok) {
      set({ erro: resultado.mensagem });
      return false;
    }
    set({ erro: null });
    const comandaId = get().comanda?.id;
    if (comandaId) await get().carregar(comandaId);
    return true;
  },

  limparErro: () => set({ erro: null }),
  limpar: () => set({ comanda: null, erro: null, pendenteDuplicado: null }),
}));
