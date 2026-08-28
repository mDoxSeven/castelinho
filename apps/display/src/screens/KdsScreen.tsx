import { useEffect, useRef, useState } from "react";
import type { ItemKds, ItemStatus } from "@castelinho/shared";
import { atualizarStatusItem, buscarKds } from "../lib/api";
import { tocarNovoPedido } from "../lib/som";

interface KdsScreenProps {
  sinalAtualizacao: number;
}

const PROXIMO_STATUS: Partial<Record<ItemStatus, ItemStatus>> = {
  pendente: "em_preparo",
  em_preparo: "pronto",
  pronto: "entregue",
};

const STATUS_LABEL: Record<ItemStatus, string> = {
  pendente: "Pendente",
  em_preparo: "Em preparo",
  pronto: "Pronto",
  entregue: "Entregue",
};

const COLUNAS: ItemStatus[] = ["pendente", "em_preparo", "pronto"];

function identificarComanda(item: ItemKds): string {
  if (item.comandaTipo === "mesa" && item.mesaId != null) return `Mesa ${item.mesaId}`;
  return `#${item.comandaId}`;
}

function minutosDesde(iso: string): number {
  return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
}

function corPorTempo(minutos: number): string {
  if (minutos >= 20) return "border-red-500 bg-red-950 animate-pulse";
  if (minutos >= 10) return "border-amber-400 bg-amber-950";
  return "border-emerald-500 bg-emerald-950";
}

/** Cores fixas por índice de fornada (seção 6, item 2) — só pra identificar visualmente quem sai junto do forno. */
const CORES_FORNADA = ["bg-sky-500", "bg-fuchsia-500", "bg-lime-500", "bg-orange-500", "bg-purple-500"];

export default function KdsScreen({ sinalAtualizacao }: KdsScreenProps): JSX.Element {
  const [itens, setItens] = useState<ItemKds[]>([]);
  const idsConhecidos = useRef<Set<number>>(new Set());
  const primeiraCarga = useRef(true);

  useEffect(() => {
    buscarKds()
      .then((novos) => {
        const idsNovos = new Set(novos.map((i) => i.itemId));
        const apareceuAlgumNovo = [...idsNovos].some((id) => !idsConhecidos.current.has(id));
        if (!primeiraCarga.current && apareceuAlgumNovo) tocarNovoPedido();
        idsConhecidos.current = idsNovos;
        primeiraCarga.current = false;
        setItens(novos);
      })
      .catch(() => {
        // rede fora do ar — mantém a última fila conhecida na tela
      });
  }, [sinalAtualizacao]);

  async function avancarStatus(item: ItemKds): Promise<void> {
    const proximo = PROXIMO_STATUS[item.status];
    if (!proximo) return;
    setItens((atual) => atual.map((i) => (i.itemId === item.itemId ? { ...i, status: proximo } : i)));
    try {
      await atualizarStatusItem(item.itemId, proximo);
    } catch {
      // se falhar, o próximo fetch (sinalAtualizacao ou polling) corrige a tela
    }
  }

  return (
    <div className="grid h-full grid-cols-3 gap-4 bg-neutral-950 p-4 text-white">
      {COLUNAS.map((status) => {
        const itensDaColuna = itens.filter((i) => i.status === status);
        return (
          <div key={status} className="flex flex-col overflow-hidden rounded-2xl bg-neutral-900 shadow-lg ring-1 ring-white/5">
            <h2 className="border-b border-neutral-800 px-4 py-3 text-2xl font-bold">
              {STATUS_LABEL[status]}
              <span className="ml-2 text-base font-normal text-neutral-400">({itensDaColuna.length})</span>
            </h2>
            <div className="flex-1 space-y-3 overflow-y-auto p-3">
              {itensDaColuna.map((item) => {
                const minutos = minutosDesde(item.criadoEm);
                return (
                  <button
                    key={item.itemId}
                    type="button"
                    onClick={() => avancarStatus(item)}
                    className={`w-full rounded-2xl border-4 p-4 text-left shadow-md transition hover:brightness-110 active:scale-[0.98] ${corPorTempo(minutos)}`}
                  >
                    <div className="mb-1 flex items-center justify-between text-lg font-bold">
                      <span>{identificarComanda(item)}</span>
                      <span>{minutos} min</span>
                    </div>
                    <p className="text-2xl font-extrabold leading-tight">{item.descricao}</p>
                    {item.impressaoFalhou && (
                      <p className="mt-2 inline-block rounded bg-red-600 px-2 py-1 text-lg font-black uppercase tracking-wide text-white">
                        ⚠ NÃO IMPRESSO
                      </p>
                    )}
                    {item.observacoes.length > 0 && (
                      <p className="mt-2 text-xl font-black uppercase tracking-wide text-yellow-300">
                        {item.observacoes.join(" · ")}
                      </p>
                    )}
                    {(item.minutosEstimados != null || item.fornadaId != null) && (
                      <div className="mt-2 flex items-center gap-2 text-sm font-semibold text-white/70">
                        {item.minutosEstimados != null && <span>🔥 pronta em ~{item.minutosEstimados} min</span>}
                        {item.fornadaId != null && (
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-bold text-black ${
                              CORES_FORNADA[item.fornadaId % CORES_FORNADA.length]
                            }`}
                          >
                            assar junto
                          </span>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
              {itensDaColuna.length === 0 && (
                <p className="p-4 text-center text-neutral-600">— vazio —</p>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
