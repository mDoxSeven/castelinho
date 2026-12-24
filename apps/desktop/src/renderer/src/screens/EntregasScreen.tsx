import OperacaoPedido from "../components/OperacaoPedido";
import { useEffect, useState } from "react";
import type { Comanda, EntregaRoteirizada } from "@castelinho/shared";
import { useComandaStore } from "../store/useComandaStore";
import { useNavegacaoStore } from "../store/useNavegacaoStore";
import { Button, Card, EmptyState, PageHeader } from "../components/ui";

export default function EntregasScreen(): JSX.Element {
  const fecharEntregas = useNavegacaoStore((s) => s.fecharEntregas);
  const carregarComanda = useComandaStore((s) => s.carregar);
  const abrirComandaNaTela = useNavegacaoStore((s) => s.abrirComanda);

  const [fila, setFila] = useState<Comanda[]>([]);
  const [rotas, setRotas] = useState<EntregaRoteirizada[]>([]);
  const [erro, setErro] = useState("");
  const [carregando, setCarregando] = useState(true);

  function carregar(): void {
    Promise.all([window.castelinho.comandas.deliveryEmAndamento(), window.castelinho.entregas.listarFila()]).then(([pedidos, listaRotas]) => {
      setFila(pedidos);
      setRotas(listaRotas);
      setErro("");
    }).catch(() => setErro("Falha ao carregar entregas. Tente atualizar."))
      .finally(() => setCarregando(false));
  }

  useEffect(() => {
    carregar();
    const intervalo = window.setInterval(carregar, 5000);
    return () => window.clearInterval(intervalo);
  }, []);

  async function verComanda(comandaId: number): Promise<void> {
    await carregarComanda(comandaId);
    abrirComandaNaTela(comandaId);
  }

  return (
    <div className="flex h-full flex-col bg-neutral-50">
      <PageHeader
        title="Ver entregas"
        subtitle="Acompanhe o preparo e atualize a entrega"
        onVoltar={fecharEntregas}
        right={
          <Button variant="ghost-dark" onClick={carregar}>
            Atualizar
          </Button>
        }
      />

      <main className="flex-1 overflow-auto p-6">
        {erro && <p role="alert" className="text-red-700">{erro}</p>}
        {carregando ? (
          <p className="text-neutral-500">Carregando…</p>
        ) : fila.length === 0 ? (
          <EmptyState>Nenhuma entrega em andamento.</EmptyState>
        ) : (
          <div className="mx-auto max-w-2xl space-y-3">
            {fila.map((entrega) => (
              <Card key={entrega.id} className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <div><p className="font-bold">Pedido #{entrega.id}</p>
                    <p className="text-sm">{rotas.find(r => r.comandaId === entrega.id)?.clienteNome}</p>
                    <p className="text-sm">{rotas.find(r => r.comandaId === entrega.id)?.endereco}</p>
                    <p className="text-xs">{rotas.find(r => r.comandaId === entrega.id)?.motivo}</p>
                    <OperacaoPedido pedido={entrega} atualizar={carregar} />
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => verComanda(entrega.id)}>
                  Ver comanda
                </Button>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
