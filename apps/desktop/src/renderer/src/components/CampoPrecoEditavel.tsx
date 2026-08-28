import { useEffect, useState } from "react";
import { reaisParaCentavos } from "../lib/shared-runtime";

interface CampoPrecoEditavelProps {
  precoCentavos: number;
  onSalvar: (novoPrecoCentavos: number) => Promise<{ ok: boolean; mensagem?: string }>;
}

type Estado = "ocioso" | "salvando" | "salvo" | "erro";

/** Edita em reais, salva em centavos ao sair do campo — só chama o backend se o valor realmente mudou. */
export default function CampoPrecoEditavel({ precoCentavos, onSalvar }: CampoPrecoEditavelProps): JSX.Element {
  const [valor, setValor] = useState(() => (precoCentavos / 100).toFixed(2));
  const [estado, setEstado] = useState<Estado>("ocioso");
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    setValor((precoCentavos / 100).toFixed(2));
  }, [precoCentavos]);

  async function salvarSeMudou(): Promise<void> {
    let novoCentavos: number;
    try {
      novoCentavos = reaisParaCentavos(valor);
    } catch {
      setValor((precoCentavos / 100).toFixed(2));
      return;
    }
    if (!Number.isFinite(novoCentavos) || novoCentavos < 0) {
      setValor((precoCentavos / 100).toFixed(2));
      return;
    }
    if (novoCentavos === precoCentavos) return;

    setEstado("salvando");
    setErro(null);
    const resultado = await onSalvar(novoCentavos);
    if (resultado.ok) {
      setEstado("salvo");
      setTimeout(() => setEstado("ocioso"), 1200);
    } else {
      setEstado("erro");
      setErro(resultado.mensagem ?? "Não foi possível salvar.");
      setValor((precoCentavos / 100).toFixed(2));
    }
  }

  return (
    <div className="relative">
      <div className="flex items-center gap-1">
        <span className="text-xs text-neutral-400">R$</span>
        <input
          type="text"
          inputMode="decimal"
          value={valor}
          onChange={(e) => setValor(e.target.value)}
          onBlur={salvarSeMudou}
          onKeyDown={(e) => {
            if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          }}
          className={`h-9 w-20 rounded-lg border px-2 text-right text-sm transition focus:outline-none focus:ring-2 focus:ring-castelinho-vermelho/15 ${
            estado === "salvo"
              ? "border-emerald-500 bg-emerald-50"
              : estado === "erro"
                ? "border-red-500 bg-red-50"
                : "border-neutral-300"
          }`}
        />
      </div>
      {erro && <p className="absolute z-10 mt-1 w-40 rounded-lg bg-red-700 px-2 py-1 text-xs text-white shadow-lg">{erro}</p>}
    </div>
  );
}
