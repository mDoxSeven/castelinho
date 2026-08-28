import BetterSqlite3 from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { runMigrations } from "./migrate";
import { seedIfEmpty } from "./seed";
import { sincronizarBebidasDoCardapio } from "./repositories/estoque";

export interface OpenDatabaseOptions {
  /** Se falso, não popula o catálogo/usuários de exemplo (usado nos testes). */
  seed?: boolean;
}

/**
 * Abre (criando se necessário) o banco SQLite, aplica migrations pendentes e,
 * na primeira execução, popula o catálogo/usuários de exemplo — o app deve
 * abrir já utilizável, sem passo manual de setup (seção 11).
 */
export function openDatabase(
  filePath: string,
  options: OpenDatabaseOptions = {},
): BetterSqlite3.Database {
  if (filePath !== ":memory:") {
    mkdirSync(dirname(filePath), { recursive: true });
  }

  const db = new BetterSqlite3(filePath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  runMigrations(db);

  if (options.seed !== false) {
    seedIfEmpty(db);
  }

  // Também cobre bancos novos: as migrations rodam antes do seed, portanto
  // as bebidas seedadas precisam ser vinculadas depois que o catálogo existe.
  sincronizarBebidasDoCardapio(db);

  return db;
}
