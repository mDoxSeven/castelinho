import { useState } from "react";
import { Banner, Button, TextInput } from "./ui";

export default function CancelarPedidoModal({ comandaId, onFechar, onCancelado }: { comandaId: number; onFechar: () => void; onCancelado: () => void }): JSX.Element {
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  async function confirmar(): Promise<void> {
    if (enviando || !motivo.trim()) return;
    setEnviando(true); setErro(null);
    try { const resultado = await window.castelinho.comandas.cancelar(comandaId, motivo.trim()); if (resultado.ok) onCancelado(); else setErro(resultado.mensagem); }
    catch { setErro("Não foi possível cancelar o pedido. Confira se ele continua em aberto."); }
    finally { setEnviando(false); }
  }
  return <div role="dialog" aria-modal="true" aria-label="Excluir pedido em aberto" className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/50 p-4">
    <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl">
      <h2 className="text-lg font-bold">Excluir pedido #{comandaId}</h2>
      <p className="text-sm text-neutral-600">Os itens serão cancelados, o estoque será devolvido e a mesa será liberada. O histórico ficará preservado. Pedidos com pagamento ou itens já entregues precisam ser resolvidos antes.</p>
      {erro && <Banner tone="error">{erro}</Banner>}
      <TextInput autoFocus aria-label="Motivo da exclusão" placeholder="Motivo da exclusão" value={motivo} disabled={enviando} onChange={(e) => setMotivo(e.target.value)} />
      <div className="flex justify-end gap-2"><Button variant="ghost" disabled={enviando} onClick={onFechar}>Voltar</Button><Button disabled={enviando || !motivo.trim()} onClick={confirmar}>{enviando ? "Excluindo…" : "Confirmar exclusão"}</Button></div>
    </div>
  </div>;
}
