import { useEffect, useState } from "react";
import type { Comanda, ComandaTipo, Mesa, MesaStatus } from "@castelinho/shared";
import { useSessionStore } from "../store/useSessionStore";
import { useCardapioStore } from "../store/useCardapioStore";
import { useComandaStore } from "../store/useComandaStore";
import { useCaixaStore } from "../store/useCaixaStore";
import { useNavegacaoStore } from "../store/useNavegacaoStore";
import AbrirDeliveryModal from "../components/AbrirDeliveryModal";
import { Button, EmptyState, PageHeader } from "../components/ui";

const TIPO_LABEL: Record<Exclude<ComandaTipo, "mesa">, string> = {
  balcao: "Balcão",
  retirada: "Retirada",
  delivery: "Delivery",
};

const STATUS_LABEL: Record<MesaStatus, string> = {
  livre: "Livre",
  ocupada: "Ocupada",
  aguardando_pedido: "Aguardando pedido",
  em_preparo: "Em preparo",
  pronto: "Pronto",
  conta_pedida: "Conta pedida",
  em_pagamento: "Em pagamento",
};

const STATUS_COR: Record<MesaStatus, string> = {
  livre: "bg-emerald-500 hover:bg-emerald-600",
  ocupada: "bg-amber-500 hover:bg-amber-600",
  aguardando_pedido: "bg-sky-500 hover:bg-sky-600",
  em_preparo: "bg-violet-500 hover:bg-violet-600",
  pronto: "bg-teal-500 hover:bg-teal-600",
  conta_pedida: "bg-orange-500 hover:bg-orange-600",
  em_pagamento: "bg-pink-500 hover:bg-pink-600",
};

export default function HomeScreen(): JSX.Element {
  const usuario = useSessionStore((s) => s.usuario);
  const logout = useSessionStore((s) => s.logout);
  const carregarCardapio = useCardapioStore((s) => s.carregar);
  const abrirParaMesa = useComandaStore((s) => s.abrirParaMesa);
  const abrirNova = useComandaStore((s) => s.abrirNova);
  const carregarComanda = useComandaStore((s) => s.carregar);
  const erroComanda = useComandaStore((s) => s.erro);
  const abrirComandaNaTela = useNavegacaoStore((s) => s.abrirComanda);
  const abrirConfiguracoes = useNavegacaoStore((s) => s.abrirConfiguracoes);
  const abrirCardapio = useNavegacaoStore((s) => s.abrirCardapio);
  const abrirTelaCaixa = useNavegacaoStore((s) => s.abrirTelaCaixa);
  const abrirClientes = useNavegacaoStore((s) => s.abrirClientes);
  const abrirDiagnostico = useNavegacaoStore((s) => s.abrirDiagnostico);
  const abrirEntregas = useNavegacaoStore((s) => s.abrirEntregas);
  const abrirRelatorios = useNavegacaoStore((s) => s.abrirRelatorios);
  const abrirEstoque = useNavegacaoStore((s) => s.abrirEstoque);
  const sessaoCaixa = useCaixaStore((s) => s.sessao);
  const carregarCaixa = useCaixaStore((s) => s.carregar);

  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [carregandoMesas, setCarregandoMesas] = useState(true);
  const [comandasAbertas, setComandasAbertas] = useState<Comanda[]>([]);
  const [mesaSelecionandoId, setMesaSelecionandoId] = useState<number | null>(null);
  const [criandoTipo, setCriandoTipo] = useState<Exclude<ComandaTipo, "mesa"> | null>(null);
  const [deliveryModalAberto, setDeliveryModalAberto] = useState(false);

  function recarregarComandasAbertas(): void {
    window.castelinho.comandas.listarAbertas().then(setComandasAbertas);
  }

  useEffect(() => {
    carregarCardapio();
    carregarCaixa();
    window.castelinho.mesas.listar().then((resp) => {
      setMesas(resp);
      setCarregandoMesas(false);
    });
    recarregarComandasAbertas();
  }, [carregarCardapio, carregarCaixa]);

  async function selecionarMesa(mesa: Mesa): Promise<void> {
    setMesaSelecionandoId(mesa.id);
    const comandaId = await abrirParaMesa(mesa.id);
    setMesaSelecionandoId(null);
    if (comandaId != null) abrirComandaNaTela(comandaId);
  }

  async function criarComanda(tipo: Exclude<ComandaTipo, "mesa">): Promise<void> {
    if (tipo === "delivery") {
      setDeliveryModalAberto(true);
      return;
    }
    setCriandoTipo(tipo);
    const comandaId = await abrirNova(tipo);
    setCriandoTipo(null);
    if (comandaId != null) abrirComandaNaTela(comandaId);
  }

  async function puxarComanda(comanda: Comanda): Promise<void> {
    await carregarComanda(comanda.id);
    abrirComandaNaTela(comanda.id);
  }

  const comandasNaoMesa = comandasAbertas.filter((c) => c.tipo !== "mesa");

  return (
    <div className="flex h-full flex-col bg-neutral-50">
      <PageHeader
        title="Castelinho PDV"
        subtitle={`${usuario?.nome} · ${usuario?.perfil}`}
        right={
          <div className="flex gap-2">
            <Button variant="ghost-dark" onClick={abrirTelaCaixa}>
              <span
                className={`h-2.5 w-2.5 rounded-full ${sessaoCaixa ? "bg-emerald-400" : "bg-neutral-400"}`}
                aria-hidden
              />
              Caixa
            </Button>
            <Button variant="ghost-dark" onClick={abrirCardapio}>
              Cardápio
            </Button>
            <Button variant="ghost-dark" onClick={abrirClientes}>
              Clientes
            </Button>
            <Button variant="ghost-dark" onClick={abrirEntregas}>
              Entregas
            </Button>
            <Button variant="ghost-dark" onClick={abrirRelatorios}>
              Relatórios
            </Button>
            <Button variant="ghost-dark" onClick={abrirEstoque}>
              Estoque
            </Button>
            <Button variant="ghost-dark" onClick={abrirConfiguracoes}>
              Impressoras
            </Button>
            <Button variant="ghost-dark" onClick={abrirDiagnostico}>
              Diagnóstico
            </Button>
            <Button variant="ghost-dark" onClick={() => logout()}>
              Sair
            </Button>
          </div>
        }
      />

      <main className="flex-1 overflow-auto p-6">
        {erroComanda && (
          <p className="mb-4 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700 ring-1 ring-inset ring-red-100" role="alert">
            {erroComanda}
          </p>
        )}

        <section className="mb-8">
          <h2 className="mb-3 text-lg font-bold tracking-tight text-neutral-800">Balcão, retirada e delivery</h2>
          <div className="flex flex-wrap gap-3">
            {(Object.keys(TIPO_LABEL) as Array<Exclude<ComandaTipo, "mesa">>).map((tipo) => (
              <Button
                key={tipo}
                variant="secondary"
                size="lg"
                onClick={() => criarComanda(tipo)}
                disabled={criandoTipo != null}
              >
                {criandoTipo === tipo ? "Abrindo…" : `+ ${TIPO_LABEL[tipo]}`}
              </Button>
            ))}
          </div>

          {comandasNaoMesa.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-3">
              {comandasNaoMesa.map((comanda) => (
                <button
                  key={comanda.id}
                  type="button"
                  onClick={() => puxarComanda(comanda)}
                  className="rounded-2xl bg-white px-5 py-3 text-left shadow-sm ring-1 ring-neutral-900/[0.04] transition hover:shadow-md"
                >
                  <p className="text-sm font-semibold text-neutral-800">
                    {TIPO_LABEL[comanda.tipo as Exclude<ComandaTipo, "mesa">]} · comanda #{comanda.id}
                  </p>
                  <p className="text-xs text-neutral-500">Puxar comanda em aberto</p>
                </button>
              ))}
            </div>
          )}
        </section>

        <h2 className="mb-3 text-lg font-bold tracking-tight text-neutral-800">Mapa de mesas</h2>

        {carregandoMesas ? (
          <p className="text-neutral-500">Carregando mesas…</p>
        ) : mesas.length === 0 ? (
          <EmptyState>Nenhuma mesa cadastrada.</EmptyState>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-5">
            {mesas.map((mesa) => (
              <button
                key={mesa.id}
                type="button"
                onClick={() => selecionarMesa(mesa)}
                disabled={mesaSelecionandoId != null}
                className={`flex h-24 flex-col items-center justify-center rounded-2xl text-white shadow-sm transition disabled:opacity-60 ${STATUS_COR[mesa.status]}`}
              >
                <span className="text-2xl font-bold">{mesa.numero}</span>
                <span className="text-xs">
                  {mesaSelecionandoId === mesa.id ? "Abrindo…" : STATUS_LABEL[mesa.status]}
                </span>
              </button>
            ))}
          </div>
        )}
      </main>

      {deliveryModalAberto && (
        <AbrirDeliveryModal
          onFechar={() => setDeliveryModalAberto(false)}
          onAberto={(comandaId) => {
            setDeliveryModalAberto(false);
            abrirComandaNaTela(comandaId);
          }}
        />
      )}
    </div>
  );
}
