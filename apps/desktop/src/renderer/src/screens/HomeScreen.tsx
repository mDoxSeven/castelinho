import CancelarPedidoModal from "../components/CancelarPedidoModal";
import { LuClipboardList, LuPlus, LuWallet, LuUsers, LuTruck, LuBookOpen, LuBoxes, LuChartNoAxesColumn, LuSettings, LuWifi, LuUserRoundCog } from "react-icons/lu";
import { useEffect, useState } from "react";
import type { Comanda, ComandaComItens, ComandaTipo, Mesa, MesaStatus } from "@castelinho/shared";
import { useSessionStore } from "../store/useSessionStore";
import { useCardapioStore } from "../store/useCardapioStore";
import { useComandaStore } from "../store/useComandaStore";
import { useCaixaStore } from "../store/useCaixaStore";
import { useNavegacaoStore } from "../store/useNavegacaoStore";
import FecharContaModal from "../components/FecharContaModal";
import { Button, EmptyState } from "../components/ui";
import LogoCastelinho from "../components/LogoCastelinho";

const TIPO_LABEL: Record<ComandaTipo, string> = {
  mesa: "Mesa",
  balcao: "Balcão",
  retirada: "Retirada",
  delivery: "Delivery",
};

const TIPOS_PEDIDO = [
  { tipo: "retirada", descricao: "Cliente vem buscar o pedido" },
  { tipo: "delivery", descricao: "Pedido com endereço de entrega" },
] as const;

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
  livre: "bg-emerald-50 text-emerald-800",
  ocupada: "bg-amber-50 text-amber-800",
  aguardando_pedido: "bg-sky-50 text-sky-800",
  em_preparo: "bg-violet-50 text-violet-800",
  pronto: "bg-teal-50 text-teal-800",
  conta_pedida: "bg-orange-50 text-orange-800",
  em_pagamento: "bg-pink-50 text-pink-800",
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
  const abrirEquipe = useNavegacaoStore((s) => s.abrirEquipe);
  const sessaoCaixa = useCaixaStore((s) => s.sessao);
  const carregandoCaixa = useCaixaStore((s) => s.carregando);
  const erroCaixa = useCaixaStore((s) => s.erro);
  const carregarCaixa = useCaixaStore((s) => s.carregar);

  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [carregandoMesas, setCarregandoMesas] = useState(true);
  const [comandasAbertas, setComandasAbertas] = useState<Comanda[]>([]);
  const [mesaSelecionandoId, setMesaSelecionandoId] = useState<number | null>(null);
  const [criandoTipo, setCriandoTipo] = useState<Exclude<ComandaTipo, "mesa"> | null>(null);
  const [retomandoId, setRetomandoId] = useState<number | null>(null);
  const [filtro, setFiltro] = useState<"todas" | "livres" | "ocupadas">("todas");
  const [falha, setFalha] = useState<string | null>(null);
  const [contaParaFechar, setContaParaFechar] = useState<ComandaComItens | null>(null);
  const [cancelandoId, setCancelandoId] = useState<number | null>(null);
  const precificacao = useCardapioStore((s) => s.precificacao);

  const [liberandoMesaId, setLiberandoMesaId] = useState<number | null>(null);
  const [falhaAcao, setFalhaAcao] = useState<string | null>(null);
  const [caixaConsultado, setCaixaConsultado] = useState(false);
  const abrindoComanda = liberandoMesaId != null || mesaSelecionandoId != null || criandoTipo != null || retomandoId != null;

  useEffect(() => {
    carregarCardapio();
    let ativo = true;
    void carregarCaixa().then(() => { if (ativo) setCaixaConsultado(true); });
    async function atualizar(): Promise<void> {
      try {
        const [novasMesas, abertas] = await Promise.all([
          window.castelinho.mesas.listar(),
          window.castelinho.comandas.listarAbertas(),
        ]);
        if (!ativo) return;
        setMesas(novasMesas);
        setComandasAbertas(abertas);
        setFalha(null);
      } catch {
        if (ativo) setFalha("Falha ao atualizar mesas e comandas.");
      } finally {
        if (ativo) setCarregandoMesas(false);
      }
    }
    void atualizar();
    const timer = setInterval(atualizar, 5000);
    return () => { ativo = false; clearInterval(timer); };
  }, [carregarCardapio, carregarCaixa]);

  async function selecionarMesa(mesa: Mesa): Promise<void> {
    setFalhaAcao(null);
    setMesaSelecionandoId(mesa.id);
    try {
      const comandaId = await abrirParaMesa(mesa.id);
      if (comandaId != null) abrirComandaNaTela(comandaId);
    } catch {
      setFalhaAcao("Não foi possível abrir a mesa. Confira o mapa antes de tentar novamente.");
    } finally {
      setMesaSelecionandoId(null);
    }
  }

  async function liberar(mesa: Mesa): Promise<void> {
    if(!window.confirm('Liberar a mesa '+mesa.numero+'? O consumo existente será mantido em uma comanda aberta no balcão, sem apagar itens nem registrar pagamento.'))return;
    setLiberandoMesaId(mesa.id);setFalhaAcao(null);
    try{const resultado=await window.castelinho.mesas.liberar(mesa.id,comandasPorMesa.get(mesa.id)?.id??null);if(!resultado.ok){setFalhaAcao(resultado.mensagem);return;}
      const [lista,abertas]=await Promise.all([window.castelinho.mesas.listar(),window.castelinho.comandas.listarAbertas()]);setMesas(lista);setComandasAbertas(abertas);
    }catch{setFalhaAcao('Não foi possível liberar a mesa.');}finally{setLiberandoMesaId(null);}
  }

  async function criarComanda(tipo: Exclude<ComandaTipo, "mesa">): Promise<void> {
    setFalhaAcao(null);
    setCriandoTipo(tipo);
    try {
      const comandaId = await abrirNova(tipo);
      if (comandaId != null) abrirComandaNaTela(comandaId);
    } catch {
      setFalhaAcao("Não foi possível abrir o pedido. Confira os pedidos em aberto antes de tentar novamente.");
    } finally {
      setCriandoTipo(null);
    }
  }

  async function puxarComanda(comanda: Comanda): Promise<void> {
    setFalhaAcao(null);
    setRetomandoId(comanda.id);
    try {
      await carregarComanda(comanda.id);
      if (useComandaStore.getState().comanda?.status !== "aberta") {
        setFalhaAcao("Esta comanda já saiu da fila. Aguarde a atualização da lista.");
        return;
      }
      abrirComandaNaTela(comanda.id);
    } catch {
      setFalhaAcao("Não foi possível retomar a comanda.");
    } finally {
      setRetomandoId(null);
    }
  }

  async function fecharPedido(id: number): Promise<void> {
    setFalhaAcao(null);
    try { const pedido = await window.castelinho.comandas.buscarComItens(id); if (pedido?.status === "aberta") setContaParaFechar(pedido); else setFalhaAcao("Este pedido já foi encerrado."); }
    catch { setFalhaAcao("Não foi possível consultar a conta."); }
  }

  function excluirPedido(id: number): void { setCancelandoId(id); }

  const comandasNaoMesa = comandasAbertas.filter((c) => c.tipo !== "mesa");
  const comandasPorMesa = new Map(comandasAbertas.filter((c) => c.mesaId != null).map((c) => [c.mesaId, c]));
  const livres = mesas.filter((mesa) => mesa.status === "livre").length;
  const mesasVisiveis = mesas.filter((mesa) =>
    filtro === "todas" || (filtro === "livres" ? mesa.status === "livre" : mesa.status !== "livre"),
  );
  const grupos = [
    { titulo: "Operação", itens: [["Gerenciar caixa", abrirTelaCaixa, LuWallet], ["Buscar clientes", abrirClientes, LuUsers], ["Ver entregas", abrirEntregas, LuTruck]] },
    { titulo: "Gestão", itens: [["Editar cardápio", abrirCardapio, LuBookOpen], ["Controlar estoque", abrirEstoque, LuBoxes], ["Ver relatórios", abrirRelatorios, LuChartNoAxesColumn], ["Gerenciar equipe", abrirEquipe, LuUserRoundCog]] },
    { titulo: "Administração", itens: [["Configurar PDV", abrirConfiguracoes, LuSettings], ["Verificar conexão", abrirDiagnostico, LuWifi]] },
  ] as const;
  const gruposVisiveis = grupos.slice(0, usuario?.perfil === "caixa" ? 1 : usuario?.perfil === "gerente" ? 2 : grupos.length);

  return (
    <div className="flex h-full bg-[#f5f3ef] text-stone-900">
      <nav aria-label="Módulos do PDV" className="flex w-44 shrink-0 flex-col overflow-y-auto bg-[#24201e] px-3 py-4 text-stone-100 xl:w-48">
        <div className="mb-4 flex items-center gap-2 px-2">
          <LogoCastelinho className="h-10 w-10 object-contain" />
          <span className="text-sm font-bold">Castelinho PDV</span>
        </div>
        {gruposVisiveis.map(({ titulo, itens }) => (
          <div key={titulo} className="mb-3">
            <p className="px-3 pb-1 text-xs font-semibold text-stone-400">{titulo}</p>
            {titulo === "Operação" && (
              <span aria-current="page" className="flex items-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-sm font-semibold"><LuClipboardList aria-hidden className="h-4 w-4 shrink-0" /> Fazer pedido</span>
            )}
            {itens.map(([rotulo, acao, Icone]) => (
              <button key={rotulo} type="button" onClick={acao}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-stone-300 hover:bg-white/10 hover:text-white">
                <Icone aria-hidden className="h-4 w-4 shrink-0" /> {rotulo}
              </button>
            ))}
          </div>
        ))}
        <div className="mt-auto border-t border-white/15 px-3 pt-4">
          <p className="truncate text-sm font-semibold">{usuario?.nome}</p>
          <p className="mb-3 text-xs capitalize text-stone-400">{usuario?.perfil}</p>
          <Button size="sm" variant="ghost-dark" onClick={() => logout()}>Sair</Button>
        </div>
      </nav>
      <main className="min-w-0 flex-1 overflow-auto pb-24 pl-5 pr-24 pt-5 xl:pl-8">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h1 className="text-3xl font-bold tracking-tight">Fazer pedido</h1>
          <span className={`rounded-full px-3 py-1.5 text-xs font-semibold ${sessaoCaixa && !carregandoCaixa && !erroCaixa ? "bg-emerald-100 text-emerald-900" : "bg-stone-200 text-stone-700"}`}>
            {!caixaConsultado || carregandoCaixa ? "Consultando caixa…" : erroCaixa ? "Caixa indisponível" : sessaoCaixa ? "Caixa aberto" : "Caixa fechado"}
          </span>
        </div>
        {falha && <p role="alert" className="mb-4 text-sm text-red-800">{falha}</p>}
        {(falhaAcao || erroComanda) && (
          <p className="mb-4 rounded-xl bg-red-50 px-4 py-2.5 text-sm text-red-700" role="alert">
            {falhaAcao || erroComanda}
          </p>
        )}
        {caixaConsultado && !carregandoCaixa && !sessaoCaixa && !erroCaixa && (
          <section className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
            <div>
              <h2 className="text-sm font-bold text-amber-950">Inicie o turno</h2>
              <p className="text-sm text-amber-900">Abra o caixa para receber pagamentos e fechar contas.</p>
            </div>
            <Button variant="neutral" size="sm" onClick={abrirTelaCaixa}>Abrir caixa</Button>
          </section>
        )}

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(240px,32%)]">
          <section className="min-w-0">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold">Mapa de mesas</h2>
                <p className="text-xs text-stone-600">Escolha uma mesa para anotar ou consultar um pedido.</p>
              </div>
              <div className="flex gap-1 rounded-lg bg-stone-200/70 p-1" role="group" aria-label="Filtrar mesas">
                {([["todas", `Todas (${mesas.length})`], ["livres", `Livres (${livres})`],
                  ["ocupadas", `Em atendimento (${mesas.length - livres})`]] as const).map(([valor, rotulo]) => (
                  <button key={valor} type="button" aria-pressed={filtro === valor} onClick={() => setFiltro(valor)}
                    className={`rounded-md px-3 py-2 text-xs font-semibold ${filtro === valor ? "bg-white shadow-sm" : "text-stone-600 hover:text-stone-900"}`}>
                    {rotulo}
                  </button>
                ))}
              </div>
            </div>

            {carregandoMesas ? (
              <p className="text-sm text-stone-600">Carregando mesas…</p>
            ) : falha && mesas.length === 0 ? null : mesasVisiveis.length === 0 ? (
              <EmptyState>{mesas.length ? "Nenhuma mesa neste filtro." : "Nenhuma mesa cadastrada."}</EmptyState>
            ) : (
              <div className="grid grid-cols-[repeat(auto-fill,minmax(128px,1fr))] gap-3">
                {mesasVisiveis.map((mesa) => {
                  const comanda = comandasPorMesa.get(mesa.id);
                  return (
                    <div key={mesa.id} className="overflow-hidden rounded-xl border border-stone-200 bg-white"><button type="button" onClick={() => selecionarMesa(mesa)} disabled={abrindoComanda}
                      className="flex min-h-28 w-full flex-col items-start bg-white p-3 text-left transition hover:border-stone-400 hover:shadow-sm disabled:opacity-60">
                      <span className="text-base font-bold">Mesa <span>{mesa.numero}</span></span>
                      <span className={`mt-1 rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_COR[mesa.status]}`}>
                        {mesaSelecionandoId === mesa.id ? "Abrindo…" : STATUS_LABEL[mesa.status]}
                      </span>
                      <span className="mt-auto pt-2 text-xs font-semibold text-stone-700">
                        {comanda ? `Ver pedido #${comanda.id}` : "Fazer pedido"}
                      </span>
                    </button>
                    {(mesa.status!=='livre'||comanda)&&<button type="button" disabled={abrindoComanda} onClick={()=>liberar(mesa)} className="min-h-11 w-full border-t border-stone-200 bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-800 disabled:opacity-50">{liberandoMesaId===mesa.id?'Liberando…':'Liberar mesa'}</button>}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
          <div className="space-y-4">
            <section className="rounded-xl border border-stone-200 bg-white p-4">
              <h2 className="mb-3 text-base font-bold">Balcão, retirada e delivery</h2>
              <div className="grid gap-2">
                {TIPOS_PEDIDO.map(({ tipo, descricao }) => (
                  <button key={tipo} type="button" onClick={() => criarComanda(tipo)} disabled={abrindoComanda}
                    className="flex w-full items-center gap-3 rounded-lg border border-stone-200 px-3 py-2.5 text-left hover:border-emerald-600 hover:bg-emerald-50 disabled:opacity-60">
                    <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-emerald-50 text-emerald-800"><LuPlus aria-hidden className="h-4 w-4" /></span>
                    <span>
                      <span className="block text-sm font-semibold">{criandoTipo === tipo ? "Abrindo…" : TIPO_LABEL[tipo]}</span>
                      <span className="block text-xs text-stone-600">{descricao}</span>
                    </span>
                  </button>
                ))}
              </div>
            </section>
            <section className="rounded-xl border border-stone-200 bg-white p-4">
              <h2 className="mb-2 text-base font-bold">Pedidos em aberto</h2>
              {carregandoMesas ? <p className="text-xs text-stone-600">Carregando pedidos…</p> :
                comandasNaoMesa.length > 0 ? (
                  <ul className="max-h-64 divide-y divide-stone-100 overflow-y-auto">
                    {comandasNaoMesa.map((comanda) => (
                      <li key={comanda.id}>
                        <button type="button" onClick={() => puxarComanda(comanda)} disabled={abrindoComanda}
                          className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-2.5 text-left hover:bg-stone-100 disabled:opacity-60">
                          <span className="text-sm font-semibold">{TIPO_LABEL[comanda.tipo]} #{comanda.id}</span>
                          <span className="text-xs text-stone-600">{retomandoId === comanda.id ? "Abrindo…" : "Ver pedido"}</span>
                        </button>
                        <div className="mb-2 flex gap-2 px-2">
                          <button type="button" onClick={() => void fecharPedido(comanda.id)} className="min-h-10 rounded-lg bg-emerald-50 px-3 text-xs font-bold text-emerald-800">Fechar / receber</button>
                          <button type="button" disabled={cancelandoId != null} onClick={() => void excluirPedido(comanda.id)} className="min-h-10 rounded-lg bg-red-50 px-3 text-xs font-bold text-red-700">{cancelandoId === comanda.id ? "Excluindo…" : "Excluir"}</button>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : <p className="text-xs text-stone-600">{falha ? "Não foi possível consultar os pedidos." : "Nenhum pedido em aberto."}</p>}
            </section>
          </div>
        </div>
      </main>

      {cancelandoId != null && <CancelarPedidoModal comandaId={cancelandoId} onFechar={() => setCancelandoId(null)} onCancelado={() => { setComandasAbertas((lista) => lista.filter((item) => item.id !== cancelandoId)); setCancelandoId(null); }} />}
      {contaParaFechar && <FecharContaModal pedidoDeMesa={contaParaFechar.tipo === "mesa"} comandaId={contaParaFechar.id} totalCentavos={contaParaFechar.totalCentavos} taxaServicoPercentualSugerida={precificacao?.taxaServicoPercentual ?? 10} onFechar={() => setContaParaFechar(null)} onFechado={() => { const id = contaParaFechar.id; setContaParaFechar(null); setComandasAbertas((lista) => lista.filter((item) => item.id !== id)); }} />}
    </div>
  );
}
