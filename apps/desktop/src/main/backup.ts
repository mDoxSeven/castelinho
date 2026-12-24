import { BrowserWindow, app, dialog, shell } from "electron";
import { copyFileSync, existsSync, lstatSync, mkdirSync, readdirSync, renameSync, statSync, unlinkSync } from "node:fs";
import { basename, join } from "node:path";
import { criarBackup, definirPastaBackupSecundaria, lerPastaBackupSecundaria, validarArquivoBackup } from "@castelinho/db";
import type { BackupInfo } from "@castelinho/shared";
import { closeDatabase, getDatabase, getDatabasePath } from "./db";

/** "Manter 14 dias de retenção" (seção 10) — por tempo, não por quantidade, já que o backup roda a cada 30 min. */
const RETENCAO_MS = 14 * 24 * 60 * 60 * 1000;
const PREFIXO_BACKUP = "castelinho-";
const PREFIXO_SEGURANCA = "castelinho-antes-de-restaurar-";

function pastaBackups(): string {
  const pasta = join(app.getPath("userData"), "backups");
  mkdirSync(pasta, { recursive: true });
  return pasta;
}

function nomeArquivoBackup(prefixo: string): string {
  return `${prefixo}${new Date().toISOString().replace(/[:.]/g, "-")}.db`;
}

function listarArquivosDeBackup(pasta: string): Array<{ nome: string; caminho: string; mtimeMs: number }> {
  return readdirSync(pasta)
    .filter((nome) => nome.startsWith(PREFIXO_BACKUP) && nome.endsWith(".db"))
    .map((nome) => {
      const caminho = join(pasta, nome);
      return { nome, caminho, mtimeMs: statSync(caminho).mtimeMs };
    });
}

/** Apaga backups com mais de 14 dias — os de segurança pré-restauração contam no mesmo limite. */
function rotacionarBackups(): void {
  const pasta = pastaBackups();
  const limite = Date.now() - RETENCAO_MS;
  for (const arquivo of listarArquivosDeBackup(pasta)) {
    if (arquivo.mtimeMs < limite) unlinkSync(arquivo.caminho);
  }
}

/**
 * Roda no início do app e periodicamente (main/index.ts) — nunca deve travar
 * o app: falha de disco não pode impedir a pizzaria de operar, então o
 * chamador trata isso como melhor-esforço (mesma filosofia da impressão).
 */
export function fazerBackupAgora(): string {
  const destino = join(pastaBackups(), nomeArquivoBackup(PREFIXO_BACKUP));
  criarBackup(getDatabase(), destino);
  rotacionarBackups();
  copiarParaPastaSecundariaSeConfigurada(destino);
  return destino;
}

export function listarBackups(): BackupInfo[] {
  return listarArquivosDeBackup(pastaBackups())
    .map(({ nome, caminho }) => {
      const stat = statSync(caminho);
      return { nomeArquivo: nome, tamanhoBytes: stat.size, criadoEm: stat.mtime.toISOString() };
    })
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm));
}

export async function abrirPastaBackups(): Promise<void> {
  const erro = await shell.openPath(pastaBackups());
  if (erro) throw new Error(erro);
}

/** Segundo destino de backup opcional (rede/pendrive, seção 10) — melhor-esforço, nunca trava o backup principal. */
function copiarParaPastaSecundariaSeConfigurada(origem: string): void {
  const pasta = buscarPastaBackupSecundaria();
  if (!pasta) return;
  try {
    if (!existsSync(pasta)) return;
    copyFileSync(origem, join(pasta, basename(origem)));
  } catch {
    // Pendrive removido ou rede fora do ar não pode impedir o backup local de ter funcionado.
  }
}

export function buscarPastaBackupSecundaria(): string | null {
  const pasta = lerPastaBackupSecundaria(getDatabase());
  return pasta != null && pasta.trim() !== "" ? pasta : null;
}

export async function escolherPastaBackupSecundaria(usuarioId: number): Promise<string | null> {
  const janela = BrowserWindow.getFocusedWindow();
  const resultado = janela
    ? await dialog.showOpenDialog(janela, { properties: ["openDirectory"] })
    : await dialog.showOpenDialog({ properties: ["openDirectory"] });
  const [pasta] = resultado.filePaths;
  if (resultado.canceled || pasta == null) return null;

  definirPastaBackupSecundaria(getDatabase(), pasta, usuarioId);
  return pasta;
}

/**
 * Restaura um backup escolhido — ação destrutiva. Faz uma cópia de segurança
 * do banco atual ANTES de tocar em qualquer coisa (se a escolha foi engano,
 * dá pra restaurar de volta), só então troca o arquivo. Não dá pra trocar o
 * banco "quente" com servidor/WebSocket já de pé, então o app reinicia
 * sozinho pra reabrir tudo do zero com o arquivo novo.
 */
export function restaurarBackup(nomeArquivo: string): void {
  const pasta = pastaBackups();
  if (typeof nomeArquivo !== "string" || basename(nomeArquivo) !== nomeArquivo ||
      !/^castelinho-(?:antes-de-restaurar-)?\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{3}Z\.db$/.test(nomeArquivo)) {
    throw new Error("Selecione um arquivo da lista de backups.");
  }
  const origem = join(pasta, nomeArquivo);
  if (!existsSync(origem) || !lstatSync(origem).isFile()) {
    throw new Error("Arquivo de backup não encontrado.");
  }
  validarArquivoBackup(origem);

  const dbPath = getDatabasePath();
  criarBackup(getDatabase(), join(pasta, nomeArquivoBackup(PREFIXO_SEGURANCA)));
  rotacionarBackups();
  const temporario = `${dbPath}.restauracao-${process.pid}`;
  try {
    copyFileSync(origem, temporario);
    const [checkpoint] = getDatabase().pragma("wal_checkpoint(TRUNCATE)") as Array<{ busy: number }>;
    if (checkpoint?.busy) throw new Error("O banco está ocupado. Tente restaurar novamente.");
    closeDatabase();
    for (const sufixo of ["-wal", "-shm"]) {
      const arquivo = `${dbPath}${sufixo}`;
      if (existsSync(arquivo)) unlinkSync(arquivo);
    }
    renameSync(temporario, dbPath);
  } catch (err) {
    if (existsSync(temporario)) unlinkSync(temporario);
    getDatabase();
    throw err;
  }

  app.relaunch();
  app.exit();
}
