import { LuBellRing, LuCircleCheck, LuCircleAlert, LuShoppingCart, LuX } from "react-icons/lu";
import { useEffect, useState } from "react";
import type { CardapioCliente, ItemSugeridoInput, StatusPedidoSugerido } from "@castelinho/shared";
import { buscarCardapioCliente, buscarStatusPedidoSugerido, chamarGarcom, enviarPedidoSugerido } from "../lib/api";
import { formatCentavos } from "../lib/currency";
import MontarPizzaCliente from "../components/MontarPizzaCliente";

interface CardapioClienteScreenProps {
  mesaId: number;
  numero: number;
  assinatura: string;
}

interface ItemCarrinho {
  chave: string;
  item: ItemSugeridoInput;
  descricao: string;
  precoUnitarioCentavos: number;
  quantidade: number;
}

const COOLDOWN_MS = 60_000;
const POLL_STATUS_MS = 4000;

function menorPreco(precos: Array<{ precoCentavos: number }>): number {
  return precos.length > 0 ? Math.min(...precos.map((p) => p.precoCentavos)) : 0;
}

function totalCarrinho(carrinho: ItemCarrinho[]): number {
  return carrinho.reduce((soma, item) => soma + item.precoUnitarioCentavos * item.quantidade, 0);
}

/**
 * Tela que o cliente vê ao escanear o QR da mesa (seção "QR de mesa" / pedido
 * via QR) — sem login: mostra o cardápio, monta o pedido (pizza meio a meio
 * completa, igual o caixa) e chama o garçom. O pedido não vai direto pra
 * cozinha: fica pendente até a equipe aceitar no caixa.
 */
export default function CardapioClienteScreen({ mesaId, numero, assinatura }: CardapioClienteScreenProps): JSX.Element {
  const [cardapio, setCardapio] = useState<CardapioCliente | null>(null);
  const [categoriaId, setCategoriaId] = useState<number | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [chamando, setChamando] = useState(false);
  const [chamado, setChamado] = useState(false);
  const [proximaChamadaEm, setProximaChamadaEm] = useState<number | null>(null);
  const [agora, setAgora] = useState(Date.now());

  const [carrinho, setCarrinho] = useState<ItemCarrinho[]>([]);
  const [carrinhoAberto, setCarrinhoAberto] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  const [pedidoEnviado, setPedidoEnviado] = useState<{ id: number; totalCentavos: number } | null>(null);
  const [statusPedido, setStatusPedido] = useState<StatusPedidoSugerido>("pendente");

  useEffect(() => {
    buscarCardapioCliente()
      .then((dados) => {
        setCardapio(dados);
        setCategoriaId((atual) => atual ?? dados.categorias[0]?.id ?? null);
      })
      .catch(() => setErro("Não foi possível carregar o cardápio. Puxe a tela pra baixo pra tentar de novo."));
  }, []);

  useEffect(() => {
    if (proximaChamadaEm == null) return;
    const intervalo = setInterval(() => setAgora(Date.now()), 1000);
    return () => clearInterval(intervalo);
  }, [proximaChamadaEm]);

  useEffect(() => {
    if (!pedidoEnviado || statusPedido !== "pendente") return;
    const intervalo = setInterval(() => {
      buscarStatusPedidoSugerido(pedidoEnviado.id, assinatura)
        .then(setStatusPedido)
        .catch(() => {
          // rede fora do ar — mantém tentando no próximo ciclo, sem travar a tela
        });
    }, POLL_STATUS_MS);
    return () => clearInterval(intervalo);
  }, [pedidoEnviado, statusPedido, assinatura]);

  async function handleChamarGarcom(): Promise<void> {
    setChamando(true);
    setErro(null);
    try {
      await chamarGarcom(mesaId, assinatura);
      setChamado(true);
      setProximaChamadaEm(Date.now() + COOLDOWN_MS);
      setTimeout(() => setChamado(false), 5000);
    } catch (err) {
      setErro(err instanceof Error ? err.message : "Não foi possível chamar o garçom agora.");
    } finally {
      setChamando(false);
    }
  }

  function adicionarPizzaAoCarrinho(item: ItemSugeridoInput, precoCentavos: number, descricao: string): void {
    setCarrinho((atual) => [
      ...atual,
      { chave: `${Date.now()}-${Math.random()}`, item, descricao, precoUnitarioCentavos: precoCentavos, quantidade: 1 },
    ]);
  }

  function adicionarProdutoAoCarrinho(produtoId: number, tamanhoId: number, nome: string, precoCentavos: number): void {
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
          chave: `${Date.now()}-${Math.random()}`,
          item: { tipo: "produto", produtoId, tamanhoId, quantidade: 1 },
          descricao: nome,
          precoUnitarioCentavos: precoCentavos,
          quantidade: 1,
        },
      ];
    });
  }

  function removerDoCarrinho(chave: string): void {
    setCarrinho((atual) => atual.filter((linha) => linha.chave !== chave));
  }

  async function enviarPedido(): Promise<void> {
    setEnviando(true);
    setErroEnvio(null);
    try {
      const itens: ItemSugeridoInput[] = carrinho.map((linha) =>
        linha.item.tipo === "produto" ? { ...linha.item, quantidade: linha.quantidade } : linha.item,
      );
      const resposta = await enviarPedidoSugerido(mesaId, itens, assinatura);
      setPedidoEnviado({ id: resposta.pedidoId, totalCentavos: resposta.totalEstimadoCentavos });
      setStatusPedido("pendente");
      setCarrinho([]);
      setCarrinhoAberto(false);
    } catch (err) {
      setErroEnvio(err instanceof Error ? err.message : "Não foi possível enviar o pedido.");
    } finally {
      setEnviando(false);
    }
  }

  function fazerNovoPedido(): void {
    setPedidoEnviado(null);
    setStatusPedido("pendente");
  }

  if (!cardapio) {
    return (
      <div className="flex h-full items-center justify-center bg-neutral-50 p-6 text-center">
        <p className="text-neutral-400">{erro ?? "Carregando cardápio…"}</p>
      </div>
    );
  }

  if (pedidoEnviado) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 bg-neutral-50 p-6 text-center">
        {statusPedido === "pendente" && (
          <>
            <p className="text-4xl">⏳</p>
            <p className="text-lg font-bold text-neutral-800">Pedido enviado!</p>
            <p className="text-sm text-neutral-500">
              Aguardando a equipe confirmar — total estimado {formatCentavos(pedidoEnviado.totalCentavos)}.
            </p>
          </>
        )}
        {statusPedido === "aceito" && (
          <>
            <LuCircleCheck aria-hidden className="mx-auto h-10 w-10 text-emerald-700" />
            <p className="text-lg font-bold text-neutral-800">Pedido aceito!</p>
            <p className="text-sm text-neutral-500">Já está sendo preparado.</p>
            <button
              type="button"
              onClick={fazerNovoPedido}
              className="mt-4 h-12 rounded-2xl bg-castelinho-verde px-6 font-bold text-white active:scale-95"
            >
              Fazer outro pedido
            </button>
          </>
        )}
        {statusPedido === "recusado" && (
          <>
            <LuCircleAlert aria-hidden className="mx-auto h-10 w-10 text-amber-700" />
            <p className="text-lg font-bold text-neutral-800">Pedido recusado</p>
            <p className="text-sm text-neutral-500">Fale com a equipe da mesa pra entender o motivo.</p>
            <button
              type="button"
              onClick={fazerNovoPedido}
              className="mt-4 h-12 rounded-2xl bg-castelinho-verde px-6 font-bold text-white active:scale-95"
            >
              Tentar de novo
            </button>
          </>
        )}
      </div>
    );
  }

  const categoriaAtual = cardapio.categorias.find((c) => c.id === categoriaId) ?? cardapio.categorias[0];
  const ehPizza = categoriaAtual?.tipo === "pizza_salgada" || categoriaAtual?.tipo === "pizza_doce";
  const emCooldown = proximaChamadaEm != null && agora < proximaChamadaEm;
  const segundosRestantes = emCooldown ? Math.ceil((proximaChamadaEm! - agora) / 1000) : 0;
  const totalItensCarrinho = carrinho.reduce((soma, linha) => soma + linha.quantidade, 0);

  return (
    <div className="flex h-full flex-col bg-neutral-50">
      <header className="bg-castelinho-vermelho px-4 pb-4 pt-6 text-center text-white">
        <img
          src="./logo-castelinho.png"
          alt="Pizzaria Castelinho"
          className="mx-auto h-20 w-20 object-contain"
          onError={(e) => {
            (e.currentTarget as HTMLImageElement).style.display = "none";
          }}
        />
        <p className="mt-1 text-sm text-castelinho-creme">Mesa {numero}</p>
      </header>

      <nav className="flex gap-2 overflow-x-auto border-b border-neutral-200 bg-white px-3 py-2">
        {cardapio.categorias.map((categoria) => (
          <button
            key={categoria.id}
            type="button"
            onClick={() => setCategoriaId(categoria.id)}
            className={`h-9 shrink-0 whitespace-nowrap rounded-full px-4 text-sm font-semibold transition ${
              categoriaAtual?.id === categoria.id
                ? "bg-castelinho-vermelho text-white"
                : "bg-neutral-100 text-neutral-600"
            }`}
          >
            {categoria.nome}
          </button>
        ))}
      </nav>

      <main className="flex-1 overflow-y-auto p-4 pb-28">
        {erro && (
          <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-inset ring-red-100">
            {erro}
          </p>
        )}

        {categoriaAtual && ehPizza && (
          <MontarPizzaCliente
            sabores={categoriaAtual.sabores}
            tamanhos={cardapio.tamanhos.filter((t) => t.codigo !== "unico" && t.ativo !== false)}
            bordas={cardapio.bordas}
            adicionais={cardapio.adicionais}
            politicaMeioAMeio={cardapio.precificacao.politicaMeioAMeio}
            bordaChargeMode={cardapio.precificacao.bordaChargeMode}
            onAdicionar={adicionarPizzaAoCarrinho}
          />
        )}

        {categoriaAtual && !ehPizza && (
          <ul className="space-y-3">
            {categoriaAtual.produtos
              .filter((produto) => produto.ativo && produto.disponivelHoje)
              .map((produto) => {
                const preco = produto.precos[0];
                return (
                  <li
                    key={produto.id}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-white p-4 shadow-sm ring-1 ring-neutral-900/[0.04]"
                  >
                    <div>
                      <p className="font-semibold text-neutral-800">{produto.nome}</p>
                      {produto.descricao && <p className="text-sm text-neutral-500">{produto.descricao}</p>}
                      <p className="mt-1 text-sm font-semibold text-castelinho-vermelho">
                        {formatCentavos(menorPreco(produto.precos))}
                      </p>
                    </div>
                    {preco && (
                      <button
                        type="button"
                        onClick={() => adicionarProdutoAoCarrinho(produto.id, preco.tamanhoId, produto.nome, preco.precoCentavos)}
                        className="h-10 shrink-0 rounded-xl bg-castelinho-verde px-4 text-sm font-bold text-white active:scale-95"
                      >
                        + Adicionar
                      </button>
                    )}
                  </li>
                );
              })}
          </ul>
        )}
      </main>

      <div className="fixed inset-x-0 bottom-0 flex gap-2 border-t border-neutral-200 bg-white/95 p-4 backdrop-blur-sm">
        <button
          type="button"
          onClick={handleChamarGarcom}
          disabled={chamando || emCooldown}
          className={`h-14 shrink-0 rounded-2xl bg-neutral-800 text-sm font-bold text-white shadow-lg transition active:scale-95 disabled:opacity-50 ${
            totalItensCarrinho > 0 ? "px-4" : "flex-1 text-lg"
          }`}
        >
          {chamando ? "Chamando…" : emCooldown ? `Aguarde ${segundosRestantes}s` : <><LuBellRing aria-hidden className="mr-1 inline-block h-4 w-4" /> Chamar garçom</>}
        </button>
        {totalItensCarrinho > 0 && (
          <button
            type="button"
            onClick={() => setCarrinhoAberto(true)}
            className="h-14 flex-1 rounded-2xl bg-castelinho-verde text-base font-bold text-white shadow-lg transition active:scale-95"
          >
            <LuShoppingCart aria-hidden className="mr-1 inline-block h-5 w-5" /> Ver pedido ({totalItensCarrinho}) · {formatCentavos(totalCarrinho(carrinho))}
          </button>
        )}
      </div>

      {chamado && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 p-6 backdrop-blur-[2px]">
          <div className="rounded-2xl bg-white p-6 text-center shadow-xl animate-fade-in-up">
            <LuBellRing aria-hidden className="mx-auto h-10 w-10 text-amber-700" />
            <p className="mt-2 text-lg font-bold text-neutral-800">Garçom chamado!</p>
            <p className="text-sm text-neutral-500">Já avisamos a equipe da Mesa {numero}.</p>
          </div>
        </div>
      )}

      {carrinhoAberto && (
        <div className="fixed inset-0 z-50 flex flex-col justify-end bg-neutral-900/40 backdrop-blur-[2px]">
          <div className="max-h-[80vh] overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl animate-fade-in-up">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-neutral-800">Seu pedido</h2>
              <button type="button" onClick={() => setCarrinhoAberto(false)} aria-label="Fechar pedido" className="p-2 text-neutral-600">
                <LuX aria-hidden className="h-5 w-5" />
              </button>
            </div>

            {erroEnvio && (
              <p className="mb-3 rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 ring-1 ring-inset ring-red-100">
                {erroEnvio}
              </p>
            )}

            {carrinho.length === 0 ? (
              <p className="py-6 text-center text-sm text-neutral-500">Seu carrinho está vazio.</p>
            ) : (
              <ul className="mb-4 space-y-3">
                {carrinho.map((linha) => (
                  <li key={linha.chave} className="flex items-start justify-between gap-3 border-b border-neutral-100 pb-3">
                    <div>
                      <p className="font-medium text-neutral-800">
                        {linha.quantidade > 1 ? `${linha.quantidade}x ` : ""}
                        {linha.descricao}
                      </p>
                      <p className="text-sm text-neutral-500">
                        {formatCentavos(linha.precoUnitarioCentavos * linha.quantidade)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removerDoCarrinho(linha.chave)}
                      className="shrink-0 text-xs font-semibold text-red-600"
                    >
                      Remover
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="mb-4 flex items-center justify-between text-base font-bold text-neutral-800">
              <span>Total estimado</span>
              <span>{formatCentavos(totalCarrinho(carrinho))}</span>
            </div>

            <button
              type="button"
              onClick={enviarPedido}
              disabled={carrinho.length === 0 || enviando}
              className="h-14 w-full rounded-2xl bg-castelinho-vermelho text-base font-bold text-white shadow-lg transition active:scale-95 disabled:opacity-50"
            >
              {enviando ? "Enviando…" : "Enviar pedido pra equipe confirmar"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
