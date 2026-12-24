import { app } from "electron";
import { join } from "node:path";
import { mkdirSync } from "node:fs";
import { openDatabase, aplicarCardapioCastelinho, precisaAtualizarCardapioCastelinho, type SqliteDatabase } from "@castelinho/db";

let db: SqliteDatabase | null = null;

/** Local: pasta userData do Electron (%APPDATA%). */
export function getDatabasePath(): string {
  return join(app.getPath("userData"), "castelinho.db");
}

/** Abre o banco uma única vez por processo. */
export function getDatabase(): SqliteDatabase {
  if (!db) {
    const aberta = openDatabase(getDatabasePath());
    try {
      if (precisaAtualizarCardapioCastelinho(aberta)) {
        const pasta = join(app.getPath("userData"), "backups");
        mkdirSync(pasta, { recursive: true });
        const nome = `castelinho-${new Date().toISOString().replace(/[:.]/g,"-")}.db`;
        aberta.prepare("VACUUM INTO ?").run(join(pasta,nome));
        aplicarCardapioCastelinho(aberta);
      }
      db = aberta;
    } catch (erro) { aberta.close(); throw erro; }
  }
  return db;
}

export function closeDatabase(): void {
  db?.close();
  db = null;
}
