import { useState } from "react";
import type { Produto } from "@castelinho/shared";
import { correspondeComTolerancia, formatCentavos } from "../lib/shared-runtime";
import { TextInput } from "./ui";

export interface NovoProdutoInput {
  produtoId: number;
  tamanhoId: number;
  quantidade?: number;
}

interface ProdutoGridProps {
  produtos: Produto[];
  onAdicionar: (input: NovoProdutoInput) => Promise<boolean>;
}

export default function ProdutoGrid({ produtos, onAdicionar }: ProdutoGridProps): JSX.Element {
  const [enviandoId, setEnviandoId] = useState<number | null>(null);
  const [busca, setBusca] = useState("");

  async function adicionar(produto: Produto): Promise<void> {
    const preco = produto.precos[0];
    if (!preco) return;
    setEnviandoId(produto.id);
    try {
      await onAdicionar({ produtoId: produto.id, tamanhoId: preco.tamanhoId, quantidade: 1 });
    } finally {
      setEnviandoId(null);
    }
  }

  const disponiveis = produtos.filter((produto) => produto.ativo && produto.disponivelHoje && produto.precos.length > 0);
  const filtrados = disponiveis.filter((produto) => !busca.trim() || correspondeComTolerancia(produto.nome, busca.trim()));

  if (disponiveis.length === 0) {
    return <p className="text-sm text-neutral-500">Nenhum item disponível nesta categoria.</p>;
  }

  return (
    <div className="space-y-4">
      <TextInput type="search" aria-label="Buscar produto" placeholder="Buscar produto nesta categoria"
        value={busca} onChange={(e) => setBusca(e.target.value)} className="max-w-sm" />
      {filtrados.length === 0 && <p className="text-sm text-stone-600">Nenhum produto encontrado.</p>}
      <div className="grid grid-cols-[repeat(auto-fill,minmax(130px,1fr))] gap-3">
      {filtrados.map((produto) => {
        const preco = produto.precos[0];
        return (
          <button
            key={produto.id}
            type="button"
            onClick={() => adicionar(produto)}
            disabled={enviandoId != null}
            className="flex min-h-[5rem] flex-col items-start justify-between rounded-2xl bg-white p-4 text-left shadow-sm ring-1 ring-neutral-900/[0.04] transition hover:shadow-md disabled:opacity-50"
          >
            <span className="font-semibold text-neutral-800">{produto.nome}</span>
            {preco && <span className="text-sm text-castelinho-vermelho">{formatCentavos(preco.precoCentavos)}</span>}
            {enviandoId === produto.id && <span className="text-xs text-neutral-400">Adicionando…</span>}
          </button>
        );
      })}
      </div>
    </div>
  );
}
