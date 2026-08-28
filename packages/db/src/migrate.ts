import type Database from "better-sqlite3";
import { migrations } from "./migrations";

interface SchemaMigrationRow {
  version: number;
}

/** Aplica, em ordem e dentro de transações, as migrations ainda não registradas em `schema_migrations`. */
export function runMigrations(db: Database.Database): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
    );
  `);

  const applied = new Set(
    db
      .prepare<[], SchemaMigrationRow>("SELECT version FROM schema_migrations")
      .all()
      .map((row) => row.version),
  );

  const pending = migrations
    .filter((migration) => !applied.has(migration.version))
    .sort((a, b) => a.version - b.version);

  for (const migration of pending) {
    const apply = db.transaction(() => {
      db.exec(migration.sql);
      db.prepare("INSERT INTO schema_migrations (version, name) VALUES (?, ?)").run(
        migration.version,
        migration.name,
      );
    });
    apply();
  }
}
