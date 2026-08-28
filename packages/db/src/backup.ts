import type Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";

/**
 * Snapshot consistente do banco (seção "backup"). `VACUUM INTO` funciona
 * mesmo em modo WAL sem precisar fechar a conexão nem parar o app — copiar o
 * arquivo `.db` na mão arriscaria pegar um estado inconsistente, já que dados
 * confirmados recentemente podem estar só no `.db-wal`.
 */
export function criarBackup(db: Database.Database, destino: string): void {
  mkdirSync(dirname(destino), { recursive: true });
  db.prepare("VACUUM INTO ?").run(destino);
}
