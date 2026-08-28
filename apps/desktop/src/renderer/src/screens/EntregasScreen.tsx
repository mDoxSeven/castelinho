import { useEffect, useState } from "react";
import type { EntregaRoteirizada } from "@castelinho/shared";
import { useComandaStore } from "../store/useComandaStore";
import { useNavegacaoStore } from "../store/useNavegacaoStore";
import { Badge, Button, Card, EmptyState, PageHeader } from "../components/ui";

/**
 * Roteirização simples de entrega (seção 6, item 9): sugestão de ordem de
 * saída agrupando por bairro — sempre recusável, o operador manda entregar
 * na ordem que quiser, isso aqui só evita ir e voltar na mesma região.
 */
export default function EntregasScreen(): JSX.Element {
  const fecharEntregas = useNavegacaoStore((s) => s.fecharEntregas);
  const carregarComanda = useComandaStore((s) => s.carregar);
  const abrirComandaNaTela = useNavegacaoStore((s) => s.abrirComanda);

  const [fila, setFila] = useState<EntregaRoteirizada[]>([]);
  const [carregando, setCarregando] = useState(true);

  function carregar(): void {
    window.castelinho.entregas.listarFila().then((lista) => {
      setFila(lista);
      setCarregando(false);
    });
  }

  useEffect(() => {
    carregar();
  }, []);

  async function verComanda(comandaId: number): Promise<void> {
    await carregarComanda(comandaId);
    abrirComandaNaTela(comandaId);
  }

  return (
    <div className="flex h-full flex-col bg-neutral-50">
      <PageHeader
        title="Fila de entregas"
        subtitle="Ordem sugerida de saída, agrupada por bairro"
        onVoltar={fecharEntregas}
        right={
          <Button variant="ghost-dark" onClick={carregar}>
            Atualizar
          </Button>
        }
      />

      <main className="flex-1 overflow-auto p-6">
        {carregando ? (
          <p className="text-neutral-500">Carregando…</p>
        ) : fila.length === 0 ? (
          <EmptyState>Nenhuma entrega pronta pra sair agora.</EmptyState>
        ) : (
          <div className="mx-auto max-w-2xl space-y-3">
            {fila.map((entrega) => (
              <Card key={entrega.comandaId} className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-castelinho-vermelho text-lg font-bold text-white">
                    {entrega.posicao}
                  </span>
                  <div>
                    <p className="font-semibold text-neutral-800">
                      {entrega.clienteNome ?? "Cliente"}
                      {entrega.bairro && (
                        <span className="ml-2">
                          <Badge tone="info">{entrega.bairro}</Badge>
                        </span>
                      )}
                    </p>
                    <p className="text-sm text-neutral-500">{entrega.endereco ?? "Endereço não informado"}</p>
                    <p className="mt-0.5 text-xs text-neutral-400">{entrega.motivo}</p>
                  </div>
                </div>
                <Button variant="ghost" size="sm" onClick={() => verComanda(entrega.comandaId)}>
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
