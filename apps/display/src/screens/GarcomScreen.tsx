import { useCallback, useEffect, useMemo, useState } from "react";
import type { CardapioCliente, ComandaComItens, ItemSugeridoInput, Mesa, Usuario } from "@castelinho/shared";
import { criarChaveCarrinho } from "../lib/chaveCarrinho";
import MontarPizzaCliente from "../components/MontarPizzaCliente";
import {
  abrirMesaGarcom,
  buscarCardapioCliente,
  buscarComandaGarcom,
  buscarMesasGarcom,
  cancelarItemGarcom,
  lancarPedidoGarcom,
  loginGarcom,
  liberarMesaGarcom,
  logoutGarcom,
} from "../lib/api";
import { formatCentavos } from "../lib/currency";

interface GarcomScreenProps {
  sinalAtualizacao: number;
}

interface SessaoLocal {
  token: string;
  usuario: Usuario;
}

interface ItemCarrinho {
  chave: string;
  item: ItemSugeridoInput;
  descricao: string;
  precoUnitarioCentavos: number;
  quantidade: number;
}

const CHAVE_SESSAO = "castelinho.garcom.sessao";

function lerSessao(): SessaoLocal | null {
  try {
    const valor = localStorage.getItem(CHAVE_SESSAO);
    return valor ? (JSON.parse(valor) as SessaoLocal) : null;
  } catch {
    return null;
  }
}

function descricaoItem(item: ComandaComItens["itens"][number]): string {
  if (item.tipo === "pizza") {
    const sabores = item.sabores.map((sabor) => sabor.nome).join(" / ");
    return `Pizza ${item.tamanhoNome ?? ""}${sabores ? ` — ${sabores}` : ""}`;
  }
  return `${item.quantidade}x ${item.produtoNome ?? "Produto"}${item.tamanhoNome ? ` — ${item.tamanhoNome}` : ""}`;
}

function totalCarrinho(carrinho: ItemCarrinho[]): number {
  return carrinho.reduce((total, linha) => total + linha.precoUnitarioCentavos * linha.quantidade, 0);
}

export default function GarcomScreen({ sinalAtualizacao }: GarcomScreenProps): JSX.Element {
  const [sessao, setSessao] = useState<SessaoLocal | null>(lerSessao);
  const [pin, setPin] = useState("");
  const [entrando, setEntrando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [comandasPorMesa, setComandasPorMesa] = useState(new Map<number, number>());
  const [mesaAtual, setMesaAtual] = useState<Mesa | null>(null);
  const [comanda, setComanda] = useState<ComandaComItens | null>(null);
  const [cardapio, setCardapio] = useState<CardapioCliente | null>(null);
  const [categoriaId, setCategoriaId] = useState<number | null>(null);
  const [carrinho, setCarrinho] = useState<ItemCarrinho[]>([]);
  const [rascunhos, setRascunhos] = useState<Record<number, boolean>>({});
  const [aba, setAba] = useState<"pedido" | "comanda">("pedido");
  const [carregandoMesa, setCarregandoMesa] = useState<number | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const encerrarLocal = useCallback(() => {
    localStorage.removeItem(CHAVE_SESSAO);
    setSessao(null);
    setMesaAtual(null);
    setComanda(null);
    setCarrinho([]);
  }, []);

  const tratarErro = useCallback(
    (err: unknown, padrao: string) => {
      const mensagem = err instanceof Error ? err.message : padrao;
      if (mensagem.toLowerCase().includes("sessão expirada")) encerrarLocal();
      setErro(mensagem);
    },
    [encerrarLocal],
  );

  const carregarMesas = useCallback(async () => {
    if (!sessao) return;
    try {
      const dados = await buscarMesasGarcom(sessao.token);
      setMesas(dados.mesas);
      setComandasPorMesa(new Map(dados.comandas.flatMap((c) => (c.mesaId == null ? [] : [[c.mesaId, c.id]]))));
      setErro(null);
    } catch (err) {
      tratarErro(err, "Não foi possível carregar as mesas.");
    }
  }, [sessao, tratarErro]);

  useEffect(() => {
    if (!sessao) return;
    carregarMesas();
    buscarCardapioCliente()
      .then((dados) => {
        setCardapio(dados);
        setCategoriaId((atual) => atual ?? dados.categorias[0]?.id ?? null);
      })
      .catch((err) => tratarErro(err, "Não foi possível carregar o cardápio."));
  }, [sessao, carregarMesas, tratarErro]);

  useEffect(() => {
    if (!sessao) return;
    carregarMesas();
    if (comanda) {
      buscarComandaGarcom(sessao.token, comanda.id)
        .then(setComanda)
        .catch(() => undefined);
    }
  }, [sinalAtualizacao]); // atualizações da cozinha/caixa chegam pelo WebSocket

  async function entrar(): Promise<void> {
    setEntrando(true);
    setErro(null);
    try {
      const resposta = await loginGarcom(pin);
      const novaSessao = { token: resposta.token, usuario: resposta.usuario };
      localStorage.setItem(CHAVE_SESSAO, JSON.stringify(novaSessao));
      setSessao(novaSessao);
      setPin("");
    } catch (err) {
      tratarErro(err, "Não foi possível entrar.");
    } finally {
      setEntrando(false);
    }
  }

  async function sair(): Promise<void> {
    if (sessao) await logoutGarcom(sessao.token).catch(() => undefined);
    encerrarLocal();
  }

  async function selecionarMesa(mesa: Mesa): Promise<void> {
    if (!sessao) return;
    setCarregandoMesa(mesa.id);
    setErro(null);
    try {
      const aberta = await abrirMesaGarcom(sessao.token, mesa.id);
      setMesaAtual(mesa);
      setComanda(aberta);
      setCarrinho([]);
      setRascunhos({});
      setAba("pedido");
    } catch (err) {
      tratarErro(err, "Não foi possível abrir a mesa.");
    } finally {
      setCarregandoMesa(null);
    }
  }

  function adicionarPizza(item: ItemSugeridoInput, precoCentavos: number, descricao: string): void {
    if (enviando) return;
    setCarrinho((atual) => [
      ...atual,
      { chave: criarChaveCarrinho(), item, descricao, precoUnitarioCentavos: precoCentavos, quantidade: 1 },
    ]);
    setAviso("Pizza adicionada à rodada.");
  }

  function adicionarProduto(produtoId: number, tamanhoId: number, descricao: string, precoCentavos: number): void {
    if (enviando) return;
    setCarrinho((atual) => {
      const existente = atual.find(
        (linha) => linha.item.tipo === "produto" && linha.item.produtoId === produtoId && linha.item.tamanhoId === tamanhoId,
      );
      if (existente) {
        return atual.map((linha) =>
          linha.chave === existente.chave ? { ...linha, quantidade: linha.quantidade + 1 } : linha,
        );
      }
      return [
        ...atual,
        {
          chave: criarChaveCarrinho(),
          item: { tipo: "produto", produtoId, tamanhoId, quantidade: 1 },
          descricao,
          precoUnitarioCentavos: precoCentavos,
          quantidade: 1,
        },
      ];
    });
    setAviso(`${descricao} adicionado à rodada.`);
  }

  async function enviarRodada(): Promise<void> {
    if (enviando || !sessao || !comanda || carrinho.length === 0) return;
    if (Object.values(rascunhos).some(Boolean)) { setErro("Há uma pizza em montagem. Volte à categoria de pizza e adicione-a à rodada ou descarte a montagem antes de enviar."); return; }
    if (!window.confirm(`Enviar estes itens à cozinha?\n\n${carrinho.map((linha) => `${linha.quantidade}x ${linha.descricao}`).join("\n")}\n\nTotal: ${formatCentavos(totalCarrinho(carrinho))}`)) return;
    setEnviando(true);
    setErro(null);
    setAviso(null);
    try {
      const itens = carrinho.map((linha) =>
        linha.item.tipo === "produto" ? { ...linha.item, quantidade: linha.quantidade } : linha.item,
      );
      const resposta = await lancarPedidoGarcom(sessao.token, comanda.id, itens);
      setComanda(resposta.comanda);
      setCarrinho([]);
      setAviso(
        resposta.impressao.impresso
          ? "Pedido lançado e impresso na cozinha."
          : `Pedido lançado. ${resposta.impressao.mensagem ?? "Impressão aguardando nova tentativa."}`,
      );
      await carregarMesas();
    } catch (err) {
      tratarErro(err, "Não foi possível enviar o pedido.");
    } finally {
      setEnviando(false);
    }
  }

  async function liberar():Promise<void>{
    if(!sessao||!mesaAtual||!comanda||enviando)return;
    if(!window.confirm('Liberar a mesa? O consumo enviado continuará no balcão. Itens da rodada ainda não enviados serão descartados.'))return;
    setEnviando(true);setErro(null);
    try{const resultado=await liberarMesaGarcom(sessao.token,mesaAtual.id,comanda.id);setMesaAtual(null);setComanda(null);setCarrinho([]);setAviso(resultado.comandaBalcaoId?'Mesa livre. Comanda #'+resultado.comandaBalcaoId+' mantida no balcão.':'Mesa liberada.');await carregarMesas();}
    catch(error){tratarErro(error,'Não foi possível liberar a mesa.');}finally{setEnviando(false);}
  }

  async function cancelar(itemId: number): Promise<void> {
    if (!sessao || !comanda) return;
    const motivo = window.prompt("Motivo obrigatório do cancelamento:")?.trim();
    if (!motivo) return;
    try {
      setComanda(await cancelarItemGarcom(sessao.token, comanda.id, itemId, motivo));
      setAviso("Item cancelado e estoque estornado.");
    } catch (err) {
      tratarErro(err, "Não foi possível cancelar o item.");
    }
  }

  const categoriaAtual = cardapio?.categorias.find((categoria) => categoria.id === categoriaId) ?? cardapio?.categorias[0];
  const ehPizza = categoriaAtual?.tipo === "pizza_salgada" || categoriaAtual?.tipo === "pizza_doce";
  const quantidadeCarrinho = carrinho.reduce((total, linha) => total + linha.quantidade, 0);
  const itensAtivos = useMemo(() => comanda?.itens.filter((item) => item.canceladoEm == null) ?? [], [comanda]);

  if (!sessao) {
    return (
      <div className="garcom-terminal flex h-full items-center justify-center bg-neutral-100 p-5">
        <form
          onSubmit={(evento) => {
            evento.preventDefault();
            entrar();
          }}
          className="w-full max-w-sm rounded-3xl bg-white p-7 shadow-xl"
        >
          <p className="text-sm font-bold uppercase tracking-widest text-castelinho-vermelho">Terminal do garçom</p>
          <h1 className="mt-2 text-2xl font-bold text-neutral-900">Entre com seu PIN</h1>
          <p className="mt-1 text-sm text-neutral-500">Use o mesmo PIN cadastrado no administrativo.</p>
          <input
            autoFocus
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={6}
            value={pin}
            onChange={(evento) => setPin(evento.target.value.replace(/\D/g, ""))}
            className="mt-6 h-16 w-full rounded-2xl border-2 border-neutral-200 text-center text-3xl font-bold tracking-[0.4em] outline-none focus:border-castelinho-vermelho"
            aria-label="PIN"
          />
          {erro && <p className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-700">{erro}</p>}
          <button
            type="submit"
            disabled={pin.length < 4 || entrando}
            className="mt-5 h-14 w-full rounded-2xl bg-castelinho-vermelho text-lg font-bold text-white disabled:opacity-40"
          >
            {entrando ? "Entrando…" : "Entrar"}
          </button>
        </form>
      </div>
    );
  }

  if (!mesaAtual || !comanda) {
    return (
      <div className="garcom-terminal flex h-full min-h-0 flex-col bg-neutral-100 text-neutral-900">
        <header className="flex items-center justify-between bg-neutral-900 px-5 py-4 text-white">
          <div>
            <h1 className="text-xl font-bold">Fazer pedido na mesa</h1>
            <p className="text-sm text-neutral-300">{sessao.usuario.nome}</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={carregarMesas} className="rounded-xl bg-white/10 px-4 py-3 font-semibold">Atualizar</button>
            <button type="button" onClick={sair} className="rounded-xl bg-white/10 px-4 py-3 font-semibold">Sair</button>
          </div>
        </header>
        {erro && <p className="m-4 rounded-xl bg-red-50 p-3 text-sm text-red-700">{erro}</p>}{aviso&&<p role="status" className="mx-4 mt-3 rounded-xl bg-emerald-50 p-3 text-sm text-emerald-800">{aviso}</p>}
        <main className="grid flex-1 auto-rows-min grid-cols-2 gap-4 overflow-y-auto p-4 sm:grid-cols-3 lg:grid-cols-5">
          {mesas.map((mesa) => {
            const comandaId = comandasPorMesa.get(mesa.id);
            return (
              <button
                key={mesa.id}
                type="button"
                disabled={carregandoMesa != null}
                onClick={() => selecionarMesa(mesa)}
                className={`min-h-32 rounded-3xl p-4 text-left shadow-sm ring-1 ring-black/5 active:scale-95 ${
                  comandaId ? "bg-amber-100 text-amber-950" : "bg-white text-neutral-900"
                }`}
              >
                <span className="block text-3xl font-black">Mesa {mesa.numero}</span>
                <span className="mt-3 block text-sm font-semibold opacity-70">
                  {carregandoMesa === mesa.id ? "Abrindo…" : comandaId ? `Ocupada · #${comandaId}` : "Livre · toque para abrir"}
                </span>
              </button>
            );
          })}
        </main>
      </div>
    );
  }

  return (
    <div className="garcom-terminal flex h-full min-h-0 flex-col bg-neutral-50 text-neutral-900">
      <header className="flex items-center justify-between bg-neutral-900 px-4 py-3 text-white">
        <button type="button" disabled={enviando} onClick={() => { if ((carrinho.length || Object.values(rascunhos).some(Boolean)) && !window.confirm("Descartar os itens ainda não enviados desta mesa?")) return; setMesaAtual(null); setComanda(null); setCarrinho([]); setRascunhos({}); }} className="rounded-xl bg-white/10 px-4 py-3 font-bold">← Mesas</button>
        <div className="text-center">
          <h1 className="text-lg font-black">Mesa {mesaAtual.numero}</h1>
          <p className="text-xs text-neutral-300">Comanda #{comanda.id} · {sessao.usuario.nome}</p>
        </div>
        <button type="button" onClick={() => setAba(aba === "pedido" ? "comanda" : "pedido")} className="rounded-xl bg-white/10 px-4 py-3 font-bold">
          {aba === "pedido" ? `Comanda (${itensAtivos.length})` : "Cardápio"}
        </button>
      </header>

      <div className="shrink-0 border-b border-neutral-200 bg-white px-4 py-2"><button type="button" disabled={enviando} onClick={liberar} className="min-h-11 rounded-xl bg-emerald-50 px-4 text-sm font-bold text-emerald-800 disabled:opacity-50">Liberar mesa</button></div>

      {(erro || aviso) && (
        <div className={`mx-4 mt-3 rounded-xl p-3 text-sm ${erro ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800"}`}>
          {erro ?? aviso}
        </div>
      )}

      {aba === "comanda" ? (
        <main className="min-h-0 flex-1 overflow-y-auto p-4">
          <div className="mx-auto max-w-3xl rounded-2xl bg-white p-4 shadow-sm">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-xl font-bold">Itens já enviados</h2>
              <strong className="text-castelinho-vermelho">{formatCentavos(comanda.totalCentavos)}</strong>
            </div>
            {itensAtivos.length === 0 ? (
              <p className="py-10 text-center text-neutral-400">Nenhum item lançado.</p>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {itensAtivos.map((item) => (
                  <li key={item.id} className="flex items-center justify-between gap-3 py-4">
                    <div>
                      <p className="font-semibold">{descricaoItem(item)}</p>
                      <p className="text-sm text-neutral-500">{item.status.replace("_", " ")} · {formatCentavos(item.precoUnitarioCentavos * item.quantidade)}</p>
                    </div>
                    {item.status !== "entregue" && (
                      <button type="button" onClick={() => cancelar(item.id)} className="rounded-xl bg-red-50 px-4 py-3 text-sm font-bold text-red-700">Cancelar</button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </main>
      ) : (
        <>
          <div className="flex shrink-0 gap-2 bg-white px-3 pt-3"><button type="button" onClick={()=>{const categoria=cardapio?.categorias.find(c=>c.tipo==='pizza_salgada'||c.tipo==='pizza_doce');if(categoria)setCategoriaId(categoria.id);}} className="min-h-12 flex-1 rounded-xl bg-castelinho-vermelho px-3 font-bold text-white">Adicionar pizza</button><button type="button" onClick={()=>{const categoria=cardapio?.categorias.find(c=>c.tipo==='produto');if(categoria)setCategoriaId(categoria.id);}} className="min-h-12 flex-1 rounded-xl bg-castelinho-verde px-3 font-bold text-white">Adicionar bebida / produto</button></div>
          <nav className="flex gap-2 overflow-x-auto border-b border-neutral-200 bg-white px-3 py-2">
            {cardapio?.categorias.map((categoria) => (
              <button
                key={categoria.id}
                type="button"
                onClick={() => setCategoriaId(categoria.id)}
                className={`h-10 shrink-0 rounded-full px-4 text-sm font-semibold ${categoriaAtual?.id === categoria.id ? "bg-castelinho-vermelho text-white" : "bg-neutral-100 text-neutral-600"}`}
              >
                {categoria.nome}
              </button>
            ))}
          </nav>
          <main className="min-h-0 flex-1 overflow-y-auto p-4 pb-32">
            {!cardapio && <p className="py-10 text-center text-neutral-400">Carregando cardápio…</p>}
            {cardapio?.categorias.filter((categoria) => categoria.tipo === "pizza_salgada" || categoria.tipo === "pizza_doce").map((categoria) => (
              <div key={`${comanda.id}-${categoria.id}`} className={`mx-auto max-w-4xl ${categoriaAtual?.id === categoria.id ? "" : "hidden"}`}>
                <MontarPizzaCliente
                  sabores={categoria.sabores}
                  tamanhos={cardapio.tamanhos.filter((tamanho) => tamanho.codigo !== "unico" && tamanho.ativo !== false && categoria.sabores.some(sabor => sabor.precos.some(preco => preco.tamanhoId === tamanho.id)))}
                  bordas={cardapio.bordas}
                  adicionais={cardapio.adicionais}
                  politicaMeioAMeio={cardapio.precificacao.politicaMeioAMeio}
                  bordaChargeMode={cardapio.precificacao.bordaChargeMode}
                  onAdicionar={adicionarPizza}
                  desabilitado={enviando}
                  onRascunhoChange={(pendente) => setRascunhos((atual) => atual[categoria.id] === pendente ? atual : { ...atual, [categoria.id]: pendente })}
                />
              </div>
            ))}
            {cardapio && categoriaAtual && !ehPizza && (
              <ul className="mx-auto grid max-w-5xl gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {categoriaAtual.produtos.filter((produto) => produto.ativo && produto.disponivelHoje).map((produto) => (
                  <li key={produto.id} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-black/5">
                    <p className="text-lg font-bold">{produto.nome}</p>
                    {produto.descricao && <p className="mt-1 text-sm text-neutral-500">{produto.descricao}</p>}
                    <div className="mt-4 flex flex-wrap gap-2">
                      {produto.precos.map((preco) => {
                        const tamanho = cardapio.tamanhos.find((item) => item.id === preco.tamanhoId);
                        const descricao = tamanho?.codigo === "unico" ? produto.nome : `${produto.nome} — ${tamanho?.nome ?? ""}`;
                        return (
                          <button
                            key={preco.tamanhoId}
                            type="button"
                            onClick={() => adicionarProduto(produto.id, preco.tamanhoId, descricao, preco.precoCentavos)}
                            className="min-h-12 rounded-xl bg-castelinho-verde px-4 py-2 text-left text-sm font-bold text-white"
                          >
                            + {tamanho?.codigo === "unico" ? "Adicionar" : tamanho?.nome}<br />
                            <span className="font-medium opacity-90">{formatCentavos(preco.precoCentavos)}</span>
                          </button>
                        );
                      })}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </main>
        </>
      )}

      {carrinho.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 border-t border-neutral-200 bg-white/95 p-3 shadow-2xl backdrop-blur">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="font-bold">Rodada: {quantidadeCarrinho} item(ns)</p>
              <ul className="max-h-24 overflow-y-auto text-sm text-neutral-600">{carrinho.map((linha) => <li key={linha.chave}>{linha.quantidade}x {linha.descricao}</li>)}</ul>
            </div>
            <button type="button" disabled={enviando} onClick={() => { if (window.confirm("Limpar os itens ainda não enviados?")) setCarrinho([]); }} className="h-14 rounded-xl px-3 text-sm font-bold text-red-600">Limpar</button>
            <button type="button" onClick={enviarRodada} disabled={enviando} className="min-h-14 w-full rounded-2xl bg-castelinho-vermelho px-5 py-3 sm:w-auto font-bold text-white disabled:opacity-50">
              {enviando ? "Enviando…" : `Enviar pedido à cozinha · ${formatCentavos(totalCarrinho(carrinho))}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
