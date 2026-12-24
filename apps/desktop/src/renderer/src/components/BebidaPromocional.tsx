import { useState } from "react";
import type { ComandaComItens } from "@castelinho/shared";
import { useComandaStore } from "../store/useComandaStore";
import { Banner } from "./ui";

export default function BebidaPromocional({ comanda }: { comanda: ComandaComItens }): JSX.Element | null {
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  if (comanda.tipo !== "delivery" && comanda.tipo !== "retirada") return null;
  const ativos = comanda.itens.filter((item) => !item.canceladoEm);
  const pizzas = ativos.filter((item) => item.tipo === "pizza").reduce((total, item) => total + item.quantidade, 0);
  const brindes = ativos.filter((item) => item.bebidaPromocional).reduce((total, item) => total + item.quantidade, 0);
  const pendente = comanda.bebidaPromocional && comanda.bebidaPromocional !== "sem" && brindes < pizzas;
  async function escolher(escolha: "guarana" | "coca" | "sem"): Promise<void> {
    if (enviando) return;
    setEnviando(true); setErro(null);
    try {
      const resultado = await window.castelinho.comandas.definirBebidaPromocional(comanda.id, escolha);
      if (!resultado.ok) setErro(resultado.mensagem);
      else if (useComandaStore.getState().comanda?.id === comanda.id) useComandaStore.setState({ comanda: resultado.dado });
    } catch { setErro("Não foi possível alterar a bebida. Confira o pedido antes de tentar novamente."); }
    finally { setEnviando(false); }
  }
  return <div className="space-y-2 border-b border-neutral-200 bg-emerald-50 p-4">
    <label className="block text-sm font-bold text-emerald-900" htmlFor="bebida-promocional">Bebida de cortesia · 1 por pizza</label>
    <select id="bebida-promocional" className="h-11 w-full rounded-lg border bg-white px-2 text-sm" disabled={enviando} value={comanda.bebidaPromocional ?? "sem"} onChange={(e) => void escolher(e.target.value as "guarana" | "coca" | "sem")}>
      <option value="guarana">Guaraná 1 L · grátis</option><option value="coca">Trocar por Coca-Cola 1 L · + R$ 3,00 por unidade</option><option value="sem">Sem brinde</option>
    </select>
    <p className="text-xs text-emerald-800">{pizzas} pizza(s) · {brindes} bebida(s) promocional(is) no pedido.</p>
    {pendente && <>
      <Banner tone="warning">Brinde pendente: confira a disponibilidade da bebida de 1 litro no cardápio.</Banner>
      <button type="button" disabled={enviando} className="text-sm font-semibold text-emerald-800 underline" onClick={() => void escolher(comanda.bebidaPromocional === "coca" ? "coca" : "guarana")}>Recalcular brindes</button>
    </>}
    {erro && <Banner tone="error">{erro}</Banner>}
  </div>;
}
