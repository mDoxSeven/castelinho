import { useState } from "react";
import { Button } from "./ui";

/** Escapa um campo pro padrão CSV (aspas quando tem vírgula/aspas/quebra de linha). */
function campoCsv(valor: string | number): string {
  const texto = String(valor);
  if (/[",\n]/.test(texto)) return `"${texto.replace(/"/g, '""')}"`;
  return texto;
}

export function paraCsv(
  cabecalhos: string[],
  linhas: Array<Array<string | number>>,
): string {
  return [cabecalhos, ...linhas]
    .map((linha) => linha.map(campoCsv).join(","))
    .join("\r\n");
}

/** Exportação em CSV (seção 5.8) — sempre com diálogo nativo "Salvar como", nunca escolhe o caminho sozinho. */
export function BotaoExportarCsv({
  nomeArquivo,
  gerarCsv,
}: {
  nomeArquivo: string;
  gerarCsv: () => string;
}): JSX.Element {
  const [exportando, setExportando] = useState(false);

  async function exportar(): Promise<void> {
    setExportando(true);
    await window.castelinho.relatorios.exportarCsv(nomeArquivo, gerarCsv());
    setExportando(false);
  }

  return (
    <Button variant="ghost" size="sm" onClick={exportar} disabled={exportando}>
      {exportando ? "…" : "CSV"}
    </Button>
  );
}
