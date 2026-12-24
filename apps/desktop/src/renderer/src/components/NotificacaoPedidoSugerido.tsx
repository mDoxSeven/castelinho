import { LuBellRing } from "react-icons/lu";
import { useEffect, useRef, useState } from "react";
import type { Cardapio, ItemSugeridoInput, PedidoSugerido } from "@castelinho/shared";
import { usePedidosSugeridosStore } from "../store/usePedidosSugeridosStore";
import { useCardapioStore } from "../store/useCardapioStore";
import { useComandaStore } from "../store/useComandaStore";
import { useNavegacaoStore } from "../store/useNavegacaoStore";
import { formatCentavos } from "../lib/shared-runtime";
import { tocarPedidoSugerido } from "../lib/som";

function descreverItemSugerido(item: ItemSugeridoInput, cardapio: Cardapio | null): string {
  if (item.tipo === "pizza") {
    const tamanho = cardapio?.tamanhos.find((t) => t.id === item.tamanhoId)?.nome ?? "";
    const sabores = item.saborIds
      .map((id) => cardapio?.categorias.flatMap((c) => c.sabores).find((s) => s.id === id)?.nome ?? `#${id}`)
      .join(" / ");
    return `Pizza ${tamanho} — ${sabores}`;
  }
  const produtoNome =
    cardapio?.categorias.flatMap((c) => c.produtos).find((p) => p.id === item.produtoId)?.nome ??
    `Produto #${item.produtoId}`;
  const quantidade = item.quantidade ?? 1;
  return `${quantidade > 1 ? `${quantidade}x ` : ""}${produtoNome}`;
}

/**
 * Notificação de pedido montado pelo cliente no celular (QR da mesa) —
 * sempre pendente de aprovação, nunca vira comanda/imprime sozinho (seção
 * "pedido via QR"). Fica visível em cima de qualquer tela, igual o aviso de
 * "chamar garçom", só que do lado oposto pra não sobrepor.
 */
export default function NotificacaoPedidoSugerido(): JSX.Element | null {
  const iniciar = usePedidosSugeridosStore((s) => s.iniciar);
  const pendentes = usePedidosSugeridosStore((s) => s.pendentes);
  const aceitar = usePedidosSugeridosStore((s) => s.aceitar);
  const recusar = usePedidosSugeridosStore((s) => s.recusar);
  const cardapio = useCardapioStore((s) => s.cardapio);
  const carregarCardapio = useCardapioStore((s) => s.carregar);
  const carregarComanda = useComandaStore((s) => s.carregar);
  const abrirComandaNaTela = useNavegacaoStore((s) => s.abrirComanda);
  const quantidadeAnterior = useRef(0);
  const [processandoId, setProcessandoId] = useState<number | null>(null);
  const [falha, setFalha] = useState<{ pedidoId: number; mensagem: string } | null>(null);

  useEffect(() => {
    iniciar();
    carregarCardapio();
  }, [iniciar, carregarCardapio]);

  useEffect(() => {
    if (pendentes.length > quantidadeAnterior.current) tocarPedidoSugerido();
    quantidadeAnterior.current = pendentes.length;
  }, [pendentes.length]);

  async function handleAceitar(pedido: PedidoSugerido): Promise<void> {
    setProcessandoId(pedido.id);
    setFalha(null);
    try {
      const resultado = await aceitar(pedido.id);
      if (!resultado.ok) {
        setFalha({ pedidoId: pedido.id, mensagem: resultado.mensagem });
        return;
      }
      await carregarComanda(resultado.dado.comandaId);
      abrirComandaNaTela(resultado.dado.comandaId);
    } catch {
      setFalha({ pedidoId: pedido.id, mensagem: "Falha ao aceitar o pedido. Confira a comanda antes de tentar novamente." });
    } finally {
      setProcessandoId(null);
    }
  }

  async function handleRecusar(pedido: PedidoSugerido): Promise<void> {
    setProcessandoId(pedido.id);
    setFalha(null);
    try {
      const resultado = await recusar(pedido.id);
      if (!resultado.ok) setFalha({ pedidoId: pedido.id, mensagem: resultado.mensagem });
    } catch {
      setFalha({ pedidoId: pedido.id, mensagem: "Falha ao recusar o pedido." });
    } finally {
      setProcessandoId(null);
    }
  }

  if (pendentes.length === 0) return null;

  return (
    <div className="fixed left-4 top-4 z-[100] flex w-96 flex-col gap-2">
      {pendentes.map((pedido) => (
        <div
          key={pedido.id}
          className="rounded-2xl bg-white p-4 shadow-2xl ring-1 ring-neutral-900/[0.06] animate-fade-in-up"
        >
          <div className="mb-2 flex items-center justify-between">
            <p className="font-bold text-neutral-800">
              <LuBellRing aria-hidden className="mr-1 inline-block h-4 w-4 text-amber-600" /> {pedido.mesaNumero != null ? `Mesa ${pedido.mesaNumero}` : "Mesa"} mandou um pedido
            </p>
            <span className="text-xs text-neutral-400">
              {new Date(pedido.criadoEm).toLocaleTimeString("pt-BR")}
            </span>
          </div>
          <ul className="mb-2 space-y-0.5 text-sm text-neutral-700">
            {pedido.itens.map((item, i) => (
              <li key={i}>• {descreverItemSugerido(item, cardapio)}</li>
            ))}
          </ul>
          <p className="mb-3 text-sm font-semibold text-castelinho-vermelho">
            Total estimado: {formatCentavos(pedido.totalEstimadoCentavos)}
          </p>
          {falha?.pedidoId === pedido.id && <p role="alert" className="mb-3 text-sm text-red-800">{falha.mensagem}</p>}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => handleRecusar(pedido)}
              disabled={processandoId != null}
              className="h-10 flex-1 rounded-xl bg-neutral-200 text-sm font-semibold text-neutral-700 transition hover:bg-neutral-300 disabled:opacity-50"
            >
              Recusar
            </button>
            <button
              type="button"
              onClick={() => handleAceitar(pedido)}
              disabled={processandoId != null}
              className="h-10 flex-1 rounded-xl bg-castelinho-verde text-sm font-semibold text-white transition hover:bg-castelinho-verde-escuro disabled:opacity-50"
            >
              {processandoId === pedido.id ? "…" : "Aceitar"}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
