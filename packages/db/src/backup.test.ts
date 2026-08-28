import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { criarBackup } from "./backup";
import { openDatabase } from "./database";
import type { SqliteDatabase } from "./index";

describe("criarBackup", () => {
  let db: SqliteDatabase;
  let dir: string;

  beforeEach(() => {
    db = openDatabase(":memory:");
    dir = mkdtempSync(join(tmpdir(), "castelinho-backup-"));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it("cria o arquivo de destino, mesmo dentro de uma pasta que ainda não existe", () => {
    const destino = join(dir, "subpasta", "backup.db");
    expect(existsSync(destino)).toBe(false);

    criarBackup(db, destino);

    expect(existsSync(destino)).toBe(true);
  });

  it("gera um snapshot reabrível com os mesmos dados do banco original", () => {
    const destino = join(dir, "backup.db");
    criarBackup(db, destino);

    const restaurado = openDatabase(destino, { seed: false });
    const { total } = restaurado.prepare("SELECT COUNT(*) AS total FROM mesas").get() as { total: number };
    expect(total).toBe(10);
    restaurado.close();
  });
});
