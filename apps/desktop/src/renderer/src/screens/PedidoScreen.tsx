import { useEffect, useState } from "react";
import { formatCentavos } from "../lib/shared-runtime";
import { useCardapioStore } from "../store/useCardapioStore";
import { useComandaStore } from "../store/useComandaStore";
import { useNavegacaoStore } from "../store/useNavegacaoStore";
import PizzaBuilder from "../components/PizzaBuilder";
import ProdutoGrid from "../components/ProdutoGrid";
import ComandaResumo from "../components/ComandaResumo";
import ImpressaoAcoes from "../components/ImpressaoAcoes";
import LogoCastelinho from "../components/LogoCastelinho";
import FecharContaModal from "../components/FecharContaModal";
import { Banner, Button } from "../components/ui";

const TIPO_LABEL: Record<string, string> = {
  mesa: "Mesa",
  balcao: "Balcão",
  retirada: "Retirada",
  delivery: "Delivery",
};

export default function PedidoScreen(): JSX.Element {
  const cardapio = useCardapioStore((s) => s.cardapio);
  const precificacao = useCardapioStore((s) => s.precificacao);
  const comanda = useComandaStore((s) => s.comanda);
  const erro = useComandaStore((s) => s.erro);
  const adicionarPizza = useComandaStore((s) => s.adicionarPizza);
  const adicionarProduto = useComandaStore((s) => s.adicionarProduto);
  const pendenteDuplicado = useComandaStore((s) => s.pendenteDuplicado);
  const confirmarPendenteDuplicado = useComandaStore((s) => s.confirmarPendenteDuplicado);
  const cancelarPendenteDuplicado = useComandaStore((s) => s.cancelarPendenteDuplicado);
  const cancelarItem = useComandaStore((s) => s.cancelarItem);
  const limparErro = useComandaStore((s) => s.limparErro);
  const limparComanda = useComandaStore((s) => s.limpar);
  const voltarParaMesas = useNavegacaoStore((s) => s.voltarParaMesas);

  const categorias = cardapio?.categorias ?? [];
  const [categoriaId, setCategoriaId] = useState<number | null>(null);
  const [fecharContaAberto, setFecharContaAberto] = useState(false);

  useEffect(() => {
    if (categoriaId == null && categorias[0] != null) {
      setCategoriaId(categorias[0].id);
    }
  }, [categorias, categoriaId]);

  function voltar(): void {
    limparComanda();
    voltarParaMesas();
  }

  if (!cardapio || !precificacao || !comanda) {
    return (
      <div className="flex h-full items-center justify-center bg-neutral-50">
        <p className="text-neutral-500">Carregando comanda…</p>
      </div>
    );
  }

  const categoriaAtual = categorias.find((c) => c.id === categoriaId) ?? categorias[0];
  const tamanhosPizza = cardapio.tamanhos.filter((t) => t.codigo !== "unico");
  const ehCategoriaPizza =
    categoriaAtual?.tipo === "pizza_salgada" || categoriaAtual?.tipo === "pizza_doce";

  return (
    <div className="flex h-full bg-neutral-50">
      <div className="flex flex-1 flex-col overflow-hidden">
        <header className="flex items-center justify-between bg-castelinho-vermelho px-6 py-4 text-white shadow-sm">
          <div className="flex items-center gap-4">
            <Button variant="ghost-dark" onClick={voltar}>
              ← Mesas
            </Button>
            <LogoCastelinho className="h-10 w-10 object-contain" />
            <div>
              <h1 className="text-lg font-bold leading-tight">
                {TIPO_LABEL[comanda.tipo] ?? comanda.tipo}
                {comanda.mesaId != null ? ` — mesa nº${comanda.mesaId}` : ""}
              </h1>
              <p className="text-xs text-castelinho-creme">Comanda #{comanda.id}</p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-xs text-castelinho-creme">Total</p>
            <p className="text-xl font-bold">{formatCentavos(comanda.totalCentavos)}</p>
            {comanda.taxaEntregaCentavos != null && comanda.taxaEntregaCentavos > 0 && (
              <p className="text-xs text-castelinho-creme">
                inclui {formatCentavos(comanda.taxaEntregaCentavos)} de entrega
              </p>
            )}
          </div>
        </header>

        <nav className="flex gap-2 overflow-x-auto border-b border-neutral-200 bg-white px-4 py-2">
          {categorias.map((categoria) => (
            <button
              key={categoria.id}
              type="button"
              onClick={() => setCategoriaId(categoria.id)}
              className={`h-10 whitespace-nowrap rounded-xl px-4 text-sm font-semibold transition ${
                categoriaAtual?.id === categoria.id
                  ? "bg-castelinho-vermelho text-white"
                  : "bg-neutral-100 text-neutral-600 hover:bg-neutral-200"
              }`}
            >
              {categoria.nome}
            </button>
          ))}
        </nav>

        <main className="flex-1 overflow-y-auto p-6">
          {erro && (
            <Banner tone="error" className="mb-4">
              {erro}{" "}
              <button type="button" onClick={limparErro} className="ml-2 underline">
                fechar
              </button>
            </Banner>
          )}

          {categoriaAtual && ehCategoriaPizza && (
            <PizzaBuilder
              sabores={categoriaAtual.sabores}
              tamanhos={tamanhosPizza}
              bordas={cardapio.bordas}
              adicionais={cardapio.adicionais}
              politicaMeioAMeio={precificacao.politicaMeioAMeio}
              bordaChargeMode={precificacao.bordaChargeMode}
              onAdicionar={adicionarPizza}
            />
          )}
          {categoriaAtual && !ehCategoriaPizza && (
            <ProdutoGrid produtos={categoriaAtual.produtos} onAdicionar={adicionarProduto} />
          )}
        </main>
      </div>

      <aside className="flex h-full w-96 flex-col border-l border-neutral-200 bg-white">
        <ComandaResumo
          itens={comanda.itens}
          totalCentavos={comanda.totalCentavos}
          taxaEntregaCentavos={comanda.taxaEntregaCentavos}
          onCancelarItem={cancelarItem}
        />
        <div className="border-t border-neutral-200 p-4">
          <Button className="h-12 w-full text-base font-bold shadow" onClick={() => setFecharContaAberto(true)}>
            Fechar conta
          </Button>
        </div>
        <ImpressaoAcoes
          comandaId={comanda.id}
          tipo={comanda.tipo}
          totalCentavos={comanda.totalCentavos}
          clienteId={comanda.clienteId}
          enderecoId={comanda.enderecoId}
        />
      </aside>

      {pendenteDuplicado && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar item repetido"
          className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/50 p-4 backdrop-blur-[2px]"
        >
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <p className="text-2xl">🤔</p>
            <h2 className="mt-2 text-lg font-bold text-neutral-800">Pedido parecido</h2>
            <p className="mt-1 text-sm text-neutral-600">
              Você lançou {pendenteDuplicado.tipo === "pizza" ? "uma pizza" : "um item"} igual a esse há menos de
              3 minutos nessa comanda. Quer adicionar mesmo assim?
            </p>
            <div className="mt-4 flex gap-2">
              <Button variant="ghost" className="flex-1" onClick={cancelarPendenteDuplicado}>
                Cancelar
              </Button>
              <Button variant="secondary" className="flex-1" onClick={confirmarPendenteDuplicado}>
                Adicionar mesmo assim
              </Button>
            </div>
          </div>
        </div>
      )}

      {fecharContaAberto && (
        <FecharContaModal
          comandaId={comanda.id}
          totalCentavos={comanda.totalCentavos}
          taxaServicoPercentualSugerida={precificacao.taxaServicoPercentual}
          onFechar={() => setFecharContaAberto(false)}
          onFechado={() => {
            setFecharContaAberto(false);
            voltar();
          }}
        />
      )}
    </div>
  );
}
