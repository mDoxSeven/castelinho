import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./database";
import { fixarIpFicha, lerIpFicha } from "./repositories/configuracoes";
import type { SqliteDatabase } from "./index";

function idDoAdministrador(db: SqliteDatabase): number {
  return (db.prepare("SELECT id FROM usuarios WHERE nome = 'Admin Castelinho'").get() as { id: number }).id;
}

describe("IP fixado nos QR codes (fichas de mesa)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  it("sem nada fixado ainda, retorna null", () => {
    expect(lerIpFicha(db)).toBeNull();
  });

  it("fixa um IP e passa a devolver sempre o mesmo, mesmo chamando de novo", () => {
    fixarIpFicha(db, "192.168.0.42", usuarioId);
    expect(lerIpFicha(db)).toBe("192.168.0.42");
    expect(lerIpFicha(db)).toBe("192.168.0.42");
  });

  it("fixar de novo substitui o valor anterior (atualização explícita, não automática)", () => {
    fixarIpFicha(db, "192.168.0.42", usuarioId);
    fixarIpFicha(db, "192.168.0.99", usuarioId);
    expect(lerIpFicha(db)).toBe("192.168.0.99");
  });

  it("registra auditoria de quem fixou o IP", () => {
    fixarIpFicha(db, "10.0.0.5", usuarioId);
    const auditoria = db
      .prepare("SELECT * FROM auditoria WHERE acao = 'fixar_ip_fichas' ORDER BY id DESC LIMIT 1")
      .get() as { usuario_id: number; detalhes: string };
    expect(auditoria.usuario_id).toBe(usuarioId);
    expect(JSON.parse(auditoria.detalhes)).toEqual({ ip: "10.0.0.5" });
  });
});
