import { create } from "zustand";

interface NavegacaoState {
  comandaId: number | null;
  configuracoesAbertas: boolean;
  cardapioAberto: boolean;
  caixaAberto: boolean;
  clientesAberto: boolean;
  diagnosticoAberto: boolean;
  entregasAberto: boolean;
  relatoriosAberto: boolean;
  estoqueAberto: boolean;
  equipeAberta: boolean;
  abrirComanda: (comandaId: number) => void;
  voltarParaMesas: () => void;
  abrirConfiguracoes: () => void;
  fecharConfiguracoes: () => void;
  abrirCardapio: () => void;
  fecharCardapio: () => void;
  abrirTelaCaixa: () => void;
  fecharTelaCaixa: () => void;
  abrirClientes: () => void;
  fecharClientes: () => void;
  abrirDiagnostico: () => void;
  fecharDiagnostico: () => void;
  abrirEntregas: () => void;
  fecharEntregas: () => void;
  abrirRelatorios: () => void;
  fecharRelatorios: () => void;
  abrirEstoque: () => void;
  fecharEstoque: () => void;
  abrirEquipe: () => void;
  fecharEquipe: () => void;
}

const TELAS_FECHADAS = {
  configuracoesAbertas: false,
  cardapioAberto: false,
  caixaAberto: false,
  clientesAberto: false,
  diagnosticoAberto: false,
  entregasAberto: false,
  relatoriosAberto: false,
  estoqueAberto: false,
  equipeAberta: false,
};

export const useNavegacaoStore = create<NavegacaoState>((set) => ({
  comandaId: null,
  ...TELAS_FECHADAS,
  abrirComanda: (comandaId) => set({ comandaId, ...TELAS_FECHADAS }),
  voltarParaMesas: () => set({ comandaId: null }),
  abrirConfiguracoes: () => set({ ...TELAS_FECHADAS, configuracoesAbertas: true }),
  fecharConfiguracoes: () => set({ configuracoesAbertas: false }),
  abrirCardapio: () => set({ ...TELAS_FECHADAS, cardapioAberto: true }),
  fecharCardapio: () => set({ cardapioAberto: false }),
  abrirTelaCaixa: () => set({ ...TELAS_FECHADAS, caixaAberto: true }),
  fecharTelaCaixa: () => set({ caixaAberto: false }),
  abrirClientes: () => set({ ...TELAS_FECHADAS, clientesAberto: true }),
  fecharClientes: () => set({ clientesAberto: false }),
  abrirDiagnostico: () => set({ ...TELAS_FECHADAS, diagnosticoAberto: true }),
  fecharDiagnostico: () => set({ diagnosticoAberto: false }),
  abrirEntregas: () => set({ ...TELAS_FECHADAS, entregasAberto: true }),
  fecharEntregas: () => set({ entregasAberto: false }),
  abrirRelatorios: () => set({ ...TELAS_FECHADAS, relatoriosAberto: true }),
  fecharRelatorios: () => set({ relatoriosAberto: false }),
  abrirEstoque: () => set({ ...TELAS_FECHADAS, estoqueAberto: true }),
  fecharEstoque: () => set({ estoqueAberto: false }),
  abrirEquipe: () => set({ ...TELAS_FECHADAS, equipeAberta: true }),
  fecharEquipe: () => set({ equipeAberta: false }),
}));
