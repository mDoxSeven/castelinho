import { useMemo, useState } from "react";
import type {
  Adicional,
  Borda,
  BordaChargeMode,
  PoliticaMeioAMeio,
  Sabor,
  Tamanho,
} from "@castelinho/shared";
import { calcularPrecoItemPizza, correspondeComTolerancia, formatCentavos } from "../lib/shared-runtime";
import { Button, TextInput } from "./ui";



export interface NovaPizzaInput {
  tamanhoId: number;
  saborIds: number[];
  bordaId?: number;
  adicionalIds?: number[];
  observacoes?: string[];
}

interface PizzaBuilderProps {
  sabores: Sabor[];
  tamanhos: Tamanho[];
  bordas: Borda[];
  adicionais: Adicional[];
  politicaMeioAMeio: PoliticaMeioAMeio;
  bordaChargeMode: BordaChargeMode;
  onAdicionar: (input: NovaPizzaInput) => Promise<boolean>;
}

function precoSaborNoTamanho(sabor: Sabor, tamanhoId: number | null): number | null {
  if (tamanhoId == null) return null;
  return sabor.precos.find((p) => p.tamanhoId === tamanhoId)?.precoCentavos ?? null;
}

export default function PizzaBuilder({
  sabores,
  tamanhos,
  bordas,
  adicionais,
  politicaMeioAMeio,
  bordaChargeMode,
  onAdicionar,
}: PizzaBuilderProps): JSX.Element {
  const [tamanhoId, setTamanhoId] = useState<number | null>(tamanhos[0]?.id ?? null);
  const MAX_SABORES = tamanhos.find(t => t.id === tamanhoId)?.maxSabores ?? 4;
  const [saborIds, setSaborIds] = useState<number[]>([]);
  const [bordaId, setBordaId] = useState<number | null>(null);
  const [adicionalIds, setAdicionalIds] = useState<number[]>([]);
  const [observacaoTexto, setObservacaoTexto] = useState("");
  const [observacoes, setObservacoes] = useState<string[]>([]);
  const [busca, setBusca] = useState("");
  const [enviando, setEnviando] = useState(false);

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

  const sabotesSelecionados = saborIds
    .map((id) => sabores.find((s) => s.id === id))
    .filter((s): s is Sabor => s != null);

  const precoPreview = useMemo(() => {
    if (tamanhoId == null || sabotesSelecionados.length === 0) return null;
    const precos = sabotesSelecionados.map((sabor) => {
      const preco = precoSaborNoTamanho(sabor, tamanhoId);
      return preco != null ? { saborId: sabor.id, precoCentavos: preco } : null;
    });
    if (precos.some((p) => p == null)) return null;

    const bordaSelecionada = bordas.find((b) => b.id === bordaId);
    const adicionaisSelecionados = adicionalIds
      .map((id) => adicionais.find((a) => a.id === id))
      .filter((a): a is Adicional => a != null)
      .map((a) => ({ precoCentavos: a.precoCentavos, quantidade: 1 }));

    return calcularPrecoItemPizza({
      sabores: precos as Array<{ saborId: number; precoCentavos: number }>,
      politicaMeioAMeio,
      bordaPrecoCentavos: bordaSelecionada?.precoCentavos,
      bordaModo: bordaChargeMode,
      adicionais: adicionaisSelecionados,
    });
  }, [tamanhoId, sabotesSelecionados, bordaId, adicionalIds, bordas, adicionais, politicaMeioAMeio, bordaChargeMode]);

  async function confirmar(): Promise<void> {
    if (tamanhoId == null || saborIds.length === 0) return;
    setEnviando(true);
    const ok = await onAdicionar({
      tamanhoId,
      saborIds,
      bordaId: bordaId ?? undefined,
      adicionalIds: adicionalIds.length > 0 ? adicionalIds : undefined,
      observacoes: observacoes.length > 0 ? observacoes : undefined,
    });
    setEnviando(false);
    if (ok) {
      setSaborIds([]);
      setBordaId(null);
      setAdicionalIds([]);
      setObservacoes([]);
      setObservacaoTexto("");
    }
  }

  return (
    <div className="space-y-5">
      <section>
        <p className="mb-2 text-sm font-semibold text-neutral-600">1. Tamanho</p>
        <div className="flex flex-wrap gap-2">
          {tamanhos.map((tamanho) => (
            <button
              key={tamanho.id}
              type="button"
              onClick={() => (setTamanhoId(tamanho.id), setSaborIds([]))}
              className={`h-12 min-w-[5rem] rounded-xl px-4 font-semibold transition ${
                tamanhoId === tamanho.id
                  ? "bg-castelinho-vermelho text-white shadow-sm"
                  : "bg-white text-neutral-700 shadow-sm ring-1 ring-neutral-900/[0.04] hover:bg-neutral-50"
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
        <TextInput
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar sabor…"
          className="mb-3 h-12 text-base"
        />
        <div className="grid max-h-64 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
          {saboresFiltrados.map((sabor) => {
            const selecionado = saborIds.includes(sabor.id);
            const preco = precoSaborNoTamanho(sabor, tamanhoId);
            return (
              <button
                key={sabor.id}
                type="button"
                onClick={() => alternarSabor(sabor.id)}
                disabled={!selecionado && saborIds.length >= MAX_SABORES}
                className={`min-h-[3rem] rounded-xl px-3 py-2 text-left text-sm font-medium transition disabled:opacity-40 ${
                  selecionado
                    ? "bg-castelinho-verde text-white shadow-sm"
                    : "bg-white text-neutral-700 shadow-sm ring-1 ring-neutral-900/[0.04] hover:bg-neutral-50"
                }`}
              >
                <div>{sabor.nome}</div>
                {preco != null && <div className="text-xs opacity-80">{formatCentavos(preco)}</div>}
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <p className="mb-2 text-sm font-semibold text-neutral-600">3. Borda (opcional)</p>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setBordaId(null)}
            className={`h-11 rounded-xl px-4 text-sm font-semibold transition ${
              bordaId == null
                ? "bg-castelinho-vermelho text-white shadow-sm"
                : "bg-white text-neutral-700 shadow-sm ring-1 ring-neutral-900/[0.04]"
            }`}
          >
            Sem borda
          </button>
          {bordas.filter(b=>b.ativo && b.precoDefinido!==false).map((borda) => (
            <button
              key={borda.id}
              type="button"
              onClick={() => setBordaId(borda.id)}
              className={`h-11 rounded-xl px-4 text-sm font-semibold transition ${
                bordaId === borda.id
                  ? "bg-castelinho-vermelho text-white shadow-sm"
                  : "bg-white text-neutral-700 shadow-sm ring-1 ring-neutral-900/[0.04]"
              }`}
            >
              {borda.nome} · {formatCentavos(borda.precoCentavos)}
            </button>
          ))}
        </div>
      </section>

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
                className={`h-11 rounded-xl px-4 text-sm font-semibold transition ${
                  selecionado
                    ? "bg-castelinho-verde text-white shadow-sm"
                    : "bg-white text-neutral-700 shadow-sm ring-1 ring-neutral-900/[0.04]"
                }`}
              >
                {adicional.nome} · {formatCentavos(adicional.precoCentavos)}
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <p className="mb-2 text-sm font-semibold text-neutral-600">5. Observações</p>
        <div className="flex gap-2">
          <TextInput
            value={observacaoTexto}
            onChange={(e) => setObservacaoTexto(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                adicionarObservacao();
              }
            }}
            placeholder='Ex.: "sem cebola", "bem assada", "cortar em 8"'
            className="h-12 flex-1 text-base"
          />
          <Button variant="ghost" className="h-12" onClick={adicionarObservacao}>
            Adicionar
          </Button>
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
                  className="text-neutral-500 hover:text-neutral-900"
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
          <p className="text-sm text-neutral-500">Preço da pizza</p>
          <p className="text-2xl font-bold text-castelinho-vermelho">
            {precoPreview != null ? formatCentavos(precoPreview) : "—"}
          </p>
        </div>
        <Button
          variant="secondary"
          className="h-14 px-8 text-lg"
          onClick={confirmar}
          disabled={tamanhoId == null || saborIds.length === 0 || enviando}
        >
          {enviando ? "Adicionando…" : "Adicionar pizza ao pedido"}
        </Button>
      </div>
    </div>
  );
}
