import { useEffect, useState } from "react";
import type { HistoricoPreco } from "@castelinho/shared";
import { formatCentavos } from "../lib/shared-runtime";
import { Card, EmptyState } from "./ui";
import { BotaoExportarCsv, paraCsv } from "./ExportarCsv";

function formatarDataHora(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export default function HistoricoPrecos({
  atualizacao,
}: {
  atualizacao: unknown;
}): JSX.Element {
  const [historicoPrecos, setHistoricoPrecos] = useState<
    HistoricoPreco[] | null
  >(null);
  const [erro, setErro] = useState("");
  useEffect(() => {
    let ativo = true;
    window.castelinho.relatorios
      .historicoPrecos()
      .then((itens) => {
        if (ativo) {
          setHistoricoPrecos(itens);
          setErro("");
        }
      })
      .catch(() => {
        if (ativo) setErro("Não foi possível carregar o histórico de preços.");
      });
    return () => {
      ativo = false;
    };
  }, [atualizacao]);
  if (erro)
    return (
      <p role="alert" className="text-red-700">
        {erro}
      </p>
    );
  return (
    <Card id="historico-precos" tabIndex={-1} className="mb-8">
      <div className="mb-1 flex items-center justify-between">
        <h2 className="text-base font-bold tracking-tight text-neutral-800">
          Histórico de preços
        </h2>
        {historicoPrecos && historicoPrecos.length > 0 && (
          <BotaoExportarCsv
            nomeArquivo="historico-precos.csv"
            gerarCsv={() =>
              paraCsv(
                ["Quando", "Item", "Quem", "De", "Para"],
                historicoPrecos.map((l) => [
                  formatarDataHora(l.dataIso),
                  l.itemDescricao,
                  l.usuarioNome,
                  l.precoAnteriorCentavos != null
                    ? formatCentavos(l.precoAnteriorCentavos)
                    : "—",
                  formatCentavos(l.precoNovoCentavos),
                ]),
              )
            }
          />
        )}
      </div>
      <p className="mb-4 text-xs text-neutral-500">
        Últimas alterações de preço no cardápio, mais recente primeiro.
      </p>

      {historicoPrecos === null ? (
        <p className="text-sm text-neutral-500">Carregando…</p>
      ) : historicoPrecos.length === 0 ? (
        <EmptyState>Nenhuma alteração de preço registrada ainda.</EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-neutral-200 text-left text-neutral-500">
                <th className="py-2 pr-3">Quando</th>
                <th className="px-2 py-2">Item</th>
                <th className="px-2 py-2">Quem</th>
                <th className="px-2 py-2 text-right">De</th>
                <th className="px-2 py-2 text-right">Para</th>
              </tr>
            </thead>
            <tbody>
              {historicoPrecos.map((linha, indice) => (
                <tr key={indice} className="border-b border-neutral-100">
                  <td className="py-2 pr-3 text-neutral-500">
                    {formatarDataHora(linha.dataIso)}
                  </td>
                  <td className="px-2 py-2 font-medium text-neutral-800">
                    {linha.itemDescricao}
                  </td>
                  <td className="px-2 py-2 text-neutral-600">
                    {linha.usuarioNome}
                  </td>
                  <td className="px-2 py-2 text-right text-neutral-500">
                    {linha.precoAnteriorCentavos != null
                      ? formatCentavos(linha.precoAnteriorCentavos)
                      : "—"}
                  </td>
                  <td className="px-2 py-2 text-right font-semibold text-neutral-800">
                    {formatCentavos(linha.precoNovoCentavos)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
