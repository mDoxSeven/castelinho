import Database from "better-sqlite3";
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

export function validarArquivoBackup(caminho: string): void {
  const backup = new Database(caminho, { readonly: true, fileMustExist: true });
  try {
    const tabelas = backup.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").pluck().all();
    const migracao = backup.prepare("SELECT MAX(version) FROM schema_migrations").pluck().get();
    if (!["usuarios", "comandas", "configuracoes"].every((nome) => tabelas.includes(nome)) ||
        typeof migracao !== "number" ||
        backup.pragma("quick_check", { simple: true }) !== "ok") {
      throw new Error("O arquivo não é um backup válido do Castelinho.");
    }
  } finally {
    backup.close();
  }
}
