import { useState } from "react";
import type { ComandaItem, ItemStatus } from "@castelinho/shared";
import { formatCentavos } from "../lib/shared-runtime";
import { Badge, Button, TextInput } from "./ui";

interface ComandaResumoProps {
  itens: ComandaItem[];
  totalCentavos: number;
  taxaEntregaCentavos?: number | null;
  onCancelarItem: (itemId: number, motivo: string) => Promise<boolean>;
}

const STATUS_LABEL: Record<ItemStatus, string> = {
  pendente: "Pendente",
  em_preparo: "Em preparo",
  pronto: "Pronto",
  entregue: "Entregue",
};

const STATUS_TONE: Record<ItemStatus, "neutral" | "warning" | "success" | "info"> = {
  pendente: "neutral",
  em_preparo: "warning",
  pronto: "success",
  entregue: "info",
};

function descreverItem(item: ComandaItem): string {
  if (item.tipo === "pizza") {
    const sabores = item.sabores.map((s) => s.nome).join(" / ");
    return `Pizza ${item.tamanhoNome ?? ""} — ${sabores}`;
  }
  return `${item.produtoNome ?? "Produto"}${item.quantidade > 1 ? ` x${item.quantidade}` : ""}`;
}

export default function ComandaResumo({
  itens,
  totalCentavos,
  taxaEntregaCentavos,
  onCancelarItem,
}: ComandaResumoProps): JSX.Element {
  const [cancelandoId, setCancelandoId] = useState<number | null>(null);
  const [motivo, setMotivo] = useState("");

  async function confirmarCancelamento(itemId: number): Promise<void> {
    if (motivo.trim().length === 0) return;
    const ok = await onCancelarItem(itemId, motivo.trim());
    if (ok) {
      setCancelandoId(null);
      setMotivo("");
    }
  }

  const itensAtivos = itens.filter((item) => item.canceladoEm == null);
  const itensCancelados = itens.filter((item) => item.canceladoEm != null);

  return (
    <>
      <div className="flex-1 overflow-y-auto p-4">
        <h2 className="mb-3 text-base font-bold tracking-tight text-neutral-800">Itens do pedido</h2>

        {itensAtivos.length === 0 && (
          <p className="text-sm text-neutral-400">Escolha itens no cardápio para adicioná-los ao pedido.</p>
        )}

        <ul className="space-y-3">
          {itensAtivos.map((item) => (
            <li key={item.id} className="rounded-xl border border-neutral-200 p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-neutral-800">{descreverItem(item)}</p>
                  {item.bordaNome && <p className="text-xs text-neutral-500">Borda: {item.bordaNome}</p>}
                  {item.adicionais.length > 0 && (
                    <p className="text-xs text-neutral-500">
                      Adicionais: {item.adicionais.map((a) => a.nome).join(", ")}
                    </p>
                  )}
                  {item.observacoes.length > 0 && (
                    <p className="text-xs font-bold uppercase text-neutral-600">
                      {item.observacoes.join(" · ")}
                    </p>
                  )}
                  <div className="mt-1.5">
                    <Badge tone={STATUS_TONE[item.status]}>{STATUS_LABEL[item.status]}</Badge>
                  </div>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-castelinho-vermelho">
                    {formatCentavos(item.precoUnitarioCentavos * item.quantidade)}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCancelandoId(item.id);
                      setMotivo("");
                    }}
                    className="mt-1 text-xs font-semibold text-red-600 hover:underline"
                  >
                    Cancelar
                  </button>
                </div>
              </div>

              {cancelandoId === item.id && (
                <div className="mt-2 space-y-2 rounded-lg bg-red-50 p-2">
                  <TextInput
                    value={motivo}
                    onChange={(e) => setMotivo(e.target.value)}
                    placeholder="Motivo do cancelamento (obrigatório)"
                    className="h-10 border-red-300"
                    autoFocus
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setCancelandoId(null)}
                      className="h-9 rounded px-3 text-sm text-neutral-600"
                    >
                      Voltar
                    </button>
                    <button
                      type="button"
                      onClick={() => confirmarCancelamento(item.id)}
                      disabled={motivo.trim().length === 0}
                      className="h-9 rounded-lg bg-red-600 px-3 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-40"
                    >
                      Confirmar cancelamento
                    </button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>

        {itensCancelados.length > 0 && (
          <div className="mt-6">
            <p className="mb-2 text-xs font-semibold uppercase text-neutral-400">Cancelados</p>
            <ul className="space-y-2">
              {itensCancelados.map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border border-dashed border-neutral-200 p-2 text-xs text-neutral-400"
                >
                  <span className="line-through">{descreverItem(item)}</span>
                  <span className="ml-2">— {item.canceladoMotivo}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <div className="border-t border-neutral-200 p-4">
        {taxaEntregaCentavos != null && taxaEntregaCentavos > 0 && (
          <div className="mb-1 flex items-center justify-between text-sm text-neutral-500">
            <span>Taxa de entrega</span>
            <span>{formatCentavos(taxaEntregaCentavos)}</span>
          </div>
        )}
        <div className="flex items-center justify-between">
          <span className="text-sm text-neutral-500">Total</span>
          <span className="text-2xl font-bold text-castelinho-vermelho">{formatCentavos(totalCentavos)}</span>
        </div>
      </div>
    </>
  );
}
