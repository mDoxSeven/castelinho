import { useState } from "react";
import type { Comanda, EtapaEntrega, FormaPagamento } from "@castelinho/shared";

export const ETAPAS: Record<EtapaEntrega, string> = {
  recebido: "Recebido", cozinha: "Enviado à cozinha", em_preparo: "Em preparo",
  pronto: "Pronto", saiu_entrega: "Saiu para entrega", entregue: "Entregue",
};
export default function OperacaoPedido({pedido, atualizar}: {pedido: Comanda; atualizar: () => void}): JSX.Element {
  const [erro, setErro] = useState("");
  const [salvando, setSalvando] = useState(false);
  async function salvar(pagamento: FormaPagamento | null, etapa: EtapaEntrega): Promise<void> {
    setSalvando(true);
    try {
      const resultado = await window.castelinho.comandas.configurar(pedido.id, pagamento, etapa);
      if (resultado.ok) { setErro(""); atualizar(); } else setErro(resultado.mensagem);
    } catch { setErro("Falha ao salvar. Tente novamente."); }
    finally { setSalvando(false); }
  }
  return <div className="space-y-2 border-b p-4">
    <label className="block text-sm font-bold">Meio de pagamento
      <select className="mt-1 h-10 w-full rounded border" disabled={salvando || pedido.status === "fechada"}
        value={pedido.pagamentoPrevisto ?? ""} onChange={e => salvar((e.target.value || null) as FormaPagamento | null, pedido.etapaEntrega ?? "recebido")}>
        <option value="">A definir</option><option value="dinheiro">Dinheiro</option>
        <option value="pix">Pix</option><option value="debito">Débito</option>
        <option value="credito">Crédito (+5%)</option><option value="online">Pagamento online</option><option value="fiado">Fiado</option>
      </select>
    </label>
    {pedido.tipo === "delivery" && <label className="block text-sm font-bold">Andamento da entrega
      <select className="mt-1 h-10 w-full rounded border" disabled={salvando} value={pedido.etapaEntrega ?? "recebido"}
        onChange={e => salvar(pedido.pagamentoPrevisto ?? null, e.target.value as EtapaEntrega)}>
        {Object.entries(ETAPAS).map(([valor,nome]) => <option key={valor} value={valor}>{nome}</option>)}
      </select>
    </label>}
    {erro && <p role="alert" className="text-sm text-red-700">{erro}</p>}
  </div>;
}
