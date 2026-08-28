import { shell } from "electron";
import log from "electron-log/main";
import { dirname } from "node:path";
import { lerConfiguracaoOuPadrao, registrarAuditoria, type SqliteDatabase } from "@castelinho/db";
import { NIVEIS_DE_LOG, type NivelDeLog } from "@castelinho/shared";

/**
 * Logs rotativos com nível configurável (seção 10). `electron-log` já grava
 * em disco (`%APPDATA%\Castelinho PDV\logs\main.log`) e rotaciona sozinho
 * quando o arquivo passa de ~1 MB, renomeando pro `.old.log` — sem precisar
 * reinventar rotação na mão.
 */
const NIVEL_PADRAO: NivelDeLog = "info";
const CHAVE_NIVEL = "logs.nivel";

function ehNivelValido(valor: string): valor is NivelDeLog {
  return (NIVEIS_DE_LOG as readonly string[]).includes(valor);
}

/** Redireciona todo `console.log/warn/error/...` do processo principal pro electron-log, sem tocar em cada call site. */
export function inicializarLogger(db: SqliteDatabase): void {
  log.initialize();
  const nivelSalvo = lerConfiguracaoOuPadrao(db, CHAVE_NIVEL, NIVEL_PADRAO);
  const nivel = ehNivelValido(nivelSalvo) ? nivelSalvo : NIVEL_PADRAO;
  log.transports.file.level = nivel;
  log.transports.console.level = nivel;
  Object.assign(console, log.functions);
  log.info("Castelinho PDV iniciado.");
}

export function nivelDeLogAtual(db: SqliteDatabase): NivelDeLog {
  const nivel = lerConfiguracaoOuPadrao(db, CHAVE_NIVEL, NIVEL_PADRAO);
  return ehNivelValido(nivel) ? nivel : NIVEL_PADRAO;
}

export function definirNivelDeLog(db: SqliteDatabase, nivel: NivelDeLog, usuarioId: number): void {
  db.prepare(
    `INSERT INTO configuracoes (chave, valor) VALUES (@chave, @valor)
     ON CONFLICT(chave) DO UPDATE SET valor = @valor, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
  ).run({ chave: CHAVE_NIVEL, valor: nivel });

  log.transports.file.level = nivel;
  log.transports.console.level = nivel;

  registrarAuditoria(db, {
    usuarioId,
    acao: "definir_nivel_de_log",
    entidade: "configuracoes",
    detalhes: { nivel },
  });
}

export async function abrirPastaDeLogs(): Promise<void> {
  const caminho = log.transports.file.getFile().path;
  const erro = await shell.openPath(dirname(caminho));
  if (erro) throw new Error(erro);
}
