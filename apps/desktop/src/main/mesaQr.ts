import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { SqliteDatabase } from "@castelinho/db";

export function assinarMesa(db: SqliteDatabase, mesaId: number): string {
  const chave = "qr.segredo";
  let segredo = db.prepare("SELECT valor FROM configuracoes WHERE chave = ?").pluck().get(chave) as string | undefined;
  if (!segredo) {
    segredo = randomBytes(32).toString("hex");
    db.prepare("INSERT INTO configuracoes (chave, valor) VALUES (?, ?)").run(chave, segredo);
  }
  return createHmac("sha256", Buffer.from(segredo, "hex")).update(`mesa:${mesaId}`).digest("hex");
}

export function assinaturaMesaValida(db: SqliteDatabase, mesaId: number, assinatura: unknown): boolean {
  return typeof assinatura === "string" && /^[a-f0-9]{64}$/.test(assinatura) &&
    timingSafeEqual(Buffer.from(assinatura, "hex"), Buffer.from(assinarMesa(db, mesaId), "hex"));
}
