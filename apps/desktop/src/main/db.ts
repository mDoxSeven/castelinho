import { app } from "electron";
import { join } from "node:path";
import { openDatabase, type SqliteDatabase } from "@castelinho/db";

let db: SqliteDatabase | null = null;

/** Local: pasta userData do Electron (%APPDATA%). */
export function getDatabasePath(): string {
  return join(app.getPath("userData"), "castelinho.db");
}

/** Abre o banco uma única vez por processo. */
export function getDatabase(): SqliteDatabase {
  if (!db) {
    db = openDatabase(getDatabasePath());
  }
  return db;
}

export function closeDatabase(): void {
  db?.close();
  db = null;
}
