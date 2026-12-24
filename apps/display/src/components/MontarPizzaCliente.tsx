import { useEffect, useMemo, useState } from "react";
import type {
  Adicional,
  Borda,
  BordaChargeMode,
  ItemSugeridoPizzaInput,
  PoliticaMeioAMeio,
  Sabor,
  Tamanho,
} from "@castelinho/shared";
import { calcularPrecoItemPizza } from "../lib/pricing";
import { correspondeComTolerancia } from "../lib/busca";
import { formatCentavos } from "../lib/currency";



interface MontarPizzaClienteProps {
  sabores: Sabor[];
  tamanhos: Tamanho[];
  bordas: Borda[];
  adicionais: Adicional[];
  politicaMeioAMeio: PoliticaMeioAMeio;
  bordaChargeMode: BordaChargeMode;
  onAdicionar: (item: ItemSugeridoPizzaInput, precoCentavos: number, descricao: string) => void;
  onRascunhoChange?: (pendente: boolean) => void;
  desabilitado?: boolean;
}

function precoSaborNoTamanho(sabor: Sabor, tamanhoId: number | null): number | null {
  if (tamanhoId == null) return null;
  return sabor.precos.find((p) => p.tamanhoId === tamanhoId)?.precoCentavos ?? null;
}

/**
 * Mesma montagem que o caixa usa (tamanho → até 4 sabores → borda →
 * adicionais → observações), adaptada pro celular do cliente — "adicionar"
 * aqui só empilha no carrinho local, nada vai pro servidor até "Enviar
 * pedido" (que fica pendente até a equipe aceitar).
 */
export default function MontarPizzaCliente({
  sabores,
  tamanhos,
  bordas,
  adicionais,
  politicaMeioAMeio,
  bordaChargeMode,
  onAdicionar,
  onRascunhoChange,
  desabilitado = false,
}: MontarPizzaClienteProps): JSX.Element {
  const [tamanhoId, setTamanhoId] = useState<number | null>(tamanhos[0]?.id ?? null);
  const MAX_SABORES = tamanhos.find(t => t.id === tamanhoId)?.maxSabores ?? 4;
  const [saborIds, setSaborIds] = useState<number[]>([]);
  const [bordaId, setBordaId] = useState<number | null>(null);
  const [adicionalIds, setAdicionalIds] = useState<number[]>([]);
  const [observacaoTexto, setObservacaoTexto] = useState("");
  const [observacoes, setObservacoes] = useState<string[]>([]);
  const [busca, setBusca] = useState("");
  const temRascunho = saborIds.length > 0 || bordaId != null || adicionalIds.length > 0 || observacoes.length > 0 || observacaoTexto.trim().length > 0;
  useEffect(() => { onRascunhoChange?.(temRascunho); }, [temRascunho, onRascunhoChange]);

  const saboresFiltrados = useMemo(() => {
    const disponiveis = sabores.filter((s) => s.ativo && s.disponivelHoje);
    if (!busca.trim()) return disponiveis;
    return disponiveis.filter((s) => correspondeComTolerancia(s.nome, busca));
  }, [sabores, busca]);

  function alternarSabor(saborId: number): void {
    setSaborIds((atual) => {
      if (atual.includes(saborId)) return atual.filter((id) => id !== saborId);
      if (atual.length >= MAX_SABORES) return atual;
      return [...atual, saborId];
    });
  }

  function alternarAdicional(adicionalId: number): void {
    setAdicionalIds((atual) =>
      atual.includes(adicionalId) ? atual.filter((id) => id !== adicionalId) : [...atual, adicionalId],
    );
  }

  function adicionarObservacao(): void {
    const texto = observacaoTexto.trim();
    if (!texto) return;
    setObservacoes((atual) => [...atual, texto]);
    setObservacaoTexto("");
  }

  const saboresSelecionados = saborIds
    .map((id) => sabores.find((s) => s.id === id))
    .filter((s): s is Sabor => s != null);

  const bordaSelecionada = bordas.find((b) => b.id === bordaId);
  const adicionaisSelecionados = adicionalIds
    .map((id) => adicionais.find((a) => a.id === id))
    .filter((a): a is Adicional => a != null);

  const precoPreview = useMemo(() => {
    if (tamanhoId == null || saboresSelecionados.length === 0) return null;
    const precos = saboresSelecionados.map((sabor) => {
      const preco = precoSaborNoTamanho(sabor, tamanhoId);
      return preco != null ? { saborId: sabor.id, precoCentavos: preco } : null;
    });
    if (precos.some((p) => p == null)) return null;

    return calcularPrecoItemPizza({
      sabores: precos as Array<{ saborId: number; precoCentavos: number }>,
      politicaMeioAMeio,
      bordaPrecoCentavos: bordaSelecionada?.precoCentavos,
      bordaModo: bordaChargeMode,
      adicionais: adicionaisSelecionados.map((a) => ({ precoCentavos: a.precoCentavos, quantidade: 1 })),
    });
  }, [tamanhoId, saboresSelecionados, bordaSelecionada, adicionaisSelecionados, politicaMeioAMeio, bordaChargeMode]);

  function confirmar(): void {
    if (desabilitado || tamanhoId == null || saborIds.length === 0 || precoPreview == null) return;
    const tamanhoNome = tamanhos.find((t) => t.id === tamanhoId)?.nome ?? "";
    const descricao = `Pizza ${tamanhoNome} — ${saboresSelecionados.map((s) => s.nome).join(" / ")}`;

    onAdicionar(
      {
        tipo: "pizza",
        tamanhoId,
        saborIds,
        bordaId: bordaId ?? undefined,
        adicionalIds: adicionalIds.length > 0 ? adicionalIds : undefined,
        observacoes: [...observacoes, ...(observacaoTexto.trim() ? [observacaoTexto.trim()] : [])],
      },
      precoPreview,
      descricao,
    );

    setSaborIds([]);
    setBordaId(null);
    setAdicionalIds([]);
    setObservacoes([]);
    setObservacaoTexto("");
  }

  return (
    <fieldset disabled={desabilitado} className="min-w-0 space-y-4">
      {temRascunho && <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Esta pizza ainda está em montagem. Toque em adicionar ao pedido para enviá-la junto das bebidas. <button type="button" className="mt-2 block font-bold underline" onClick={() => { setSaborIds([]); setBordaId(null); setAdicionalIds([]); setObservacoes([]); setObservacaoTexto(""); }}>Descartar montagem</button></div>}
      <section>
        <p className="mb-2 text-sm font-semibold text-neutral-600">1. Tamanho</p>
        <div className="flex flex-wrap gap-2">
          {tamanhos.map((tamanho) => (
            <button
              key={tamanho.id}
              type="button"
              onClick={() => (setTamanhoId(tamanho.id), setSaborIds([]))}
              className={`h-11 min-w-[4.5rem] rounded-xl px-4 text-sm font-semibold transition ${
                tamanhoId === tamanho.id
                  ? "bg-castelinho-vermelho text-white"
                  : "bg-white text-neutral-700 shadow-sm ring-1 ring-neutral-900/[0.04]"
              }`}
            >
              {tamanho.nome}
            </button>
          ))}
        </div>
      </section>

      <section>
        <p className="mb-2 text-sm font-semibold text-neutral-600">
          2. Sabores ({saborIds.length}/{MAX_SABORES})
        </p>
        <input
          type="text"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar sabor…"
          className="mb-2 h-11 w-full rounded-xl border border-neutral-300 px-3 text-sm"
        />
        <div className="grid max-h-56 grid-cols-2 gap-2 overflow-y-auto">
          {saboresFiltrados.map((sabor) => {
            const selecionado = saborIds.includes(sabor.id);
            const preco = precoSaborNoTamanho(sabor, tamanhoId);
            return (
              <button
                key={sabor.id}
                type="button"
                onClick={() => alternarSabor(sabor.id)}
                disabled={!selecionado && (saborIds.length >= MAX_SABORES || preco == null)}
                className={`min-h-[2.75rem] rounded-xl px-3 py-2 text-left text-sm font-medium transition disabled:opacity-40 ${
                  selecionado
                    ? "bg-castelinho-verde text-white"
                    : "bg-white text-neutral-700 shadow-sm ring-1 ring-neutral-900/[0.04]"
                }`}
              >
                <div>{sabor.nome}</div>
                {preco != null && <div className="text-xs opacity-80">{formatCentavos(preco)}</div>}
              </button>
            );
          })}
        </div>
      </section>

      {bordas.length > 0 && (
        <section>
          <p className="mb-2 text-sm font-semibold text-neutral-600">3. Borda (opcional)</p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setBordaId(null)}
              className={`h-10 rounded-xl px-3 text-sm font-semibold transition ${
                bordaId == null ? "bg-castelinho-vermelho text-white" : "bg-white text-neutral-700 shadow-sm"
              }`}
            >
              Sem borda
            </button>
            {bordas.filter(b=>b.ativo && b.precoDefinido!==false).map((borda) => (
              <button
                key={borda.id}
                type="button"
                onClick={() => setBordaId(borda.id)}
                className={`h-10 rounded-xl px-3 text-sm font-semibold transition ${
                  bordaId === borda.id ? "bg-castelinho-vermelho text-white" : "bg-white text-neutral-700 shadow-sm"
                }`}
              >
                {borda.nome} · {formatCentavos(borda.precoCentavos)}
              </button>
            ))}
          </div>
        </section>
      )}

      {adicionais.length > 0 && (
        <section>
          <p className="mb-2 text-sm font-semibold text-neutral-600">4. Adicionais (opcional)</p>
          <div className="flex flex-wrap gap-2">
            {adicionais.map((adicional) => {
              const selecionado = adicionalIds.includes(adicional.id);
              return (
                <button
                  key={adicional.id}
                  type="button"
                  onClick={() => alternarAdicional(adicional.id)}
                  className={`h-10 rounded-xl px-3 text-sm font-semibold transition ${
                    selecionado ? "bg-castelinho-verde text-white" : "bg-white text-neutral-700 shadow-sm"
                  }`}
                >
                  {adicional.nome} · {formatCentavos(adicional.precoCentavos)}
                </button>
              );
            })}
          </div>
        </section>
      )}

      <section>
        <p className="mb-2 text-sm font-semibold text-neutral-600">5. Observações</p>
        <div className="flex gap-2">
          <input
            type="text"
            value={observacaoTexto}
            onChange={(e) => setObservacaoTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                adicionarObservacao();
              }
            }}
            placeholder='Ex.: "sem cebola"'
            className="h-11 flex-1 rounded-xl border border-neutral-300 px-3 text-sm"
          />
          <button
            type="button"
            onClick={adicionarObservacao}
            className="h-11 rounded-xl bg-neutral-200 px-4 text-sm font-semibold text-neutral-700"
          >
            +
          </button>
        </div>
        {observacoes.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-2">
            {observacoes.map((texto, i) => (
              <span
                key={`${texto}-${i}`}
                className="flex items-center gap-2 rounded-full bg-neutral-200 px-3 py-1 text-xs font-semibold uppercase text-neutral-700"
              >
                {texto}
                <button
                  type="button"
                  aria-label={`Remover observação ${texto}`}
                  onClick={() => setObservacoes((atual) => atual.filter((_, idx) => idx !== i))}
                  className="text-neutral-500"
                >
                  ×
                </button>
              </span>
            ))}
          </div>
        )}
      </section>

      <div className="flex items-center justify-between rounded-2xl bg-white p-4 shadow-sm ring-1 ring-neutral-900/[0.04]">
        <div>
          <p className="text-xs text-neutral-500">Preço da pizza</p>
          <p className="text-xl font-bold text-castelinho-vermelho">
            {precoPreview != null ? formatCentavos(precoPreview) : "—"}
          </p>
        </div>
        <button
          type="button"
          onClick={confirmar}
          disabled={tamanhoId == null || saborIds.length === 0 || precoPreview == null}
          className="h-12 rounded-xl bg-castelinho-verde px-6 text-base font-bold text-white transition active:scale-95 disabled:opacity-40"
        >
          + Adicionar pizza
        </button>
      </div>
    </fieldset>
  );
}
