import { BrowserWindow, dialog } from "electron";
import { writeFileSync } from "node:fs";

/**
 * Exportação de relatórios (seção 5.8): sempre com o diálogo nativo "Salvar
 * como" — o app nunca escolhe o caminho sozinho, e o operador vê e confirma
 * onde o arquivo vai parar.
 */
export async function salvarArquivoComDialogo(nomeSugerido: string, conteudo: string | Buffer): Promise<boolean> {
  const resultado = await dialog.showSaveDialog({ defaultPath: nomeSugerido });
  if (resultado.canceled || !resultado.filePath) return false;
  writeFileSync(resultado.filePath, conteudo);
  return true;
}

/** Exporta a janela em foco (a tela de Relatórios) como PDF — usa o mecanismo nativo do Electron, sem lib nova. */
export async function exportarJanelaAtualComoPdf(nomeSugerido: string): Promise<boolean> {
  const janela = BrowserWindow.getFocusedWindow();
  if (!janela) throw new Error("Nenhuma janela ativa pra exportar.");
  const buffer = await janela.webContents.printToPDF({});
  return salvarArquivoComDialogo(nomeSugerido, buffer);
}
