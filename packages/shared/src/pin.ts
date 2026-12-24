import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const KEY_LENGTH = 64;

export function pinDeDemonstracao(pin: string): boolean {
  return ["1010", "2020", "3030", "4040", "5050", "6060"].includes(pin);
}

export interface PinHash {
  hash: string;
  salt: string;
}

/**
 * Login por PIN precisa ser rápido no balcão (seção 5.9), então usamos scrypt
 * do próprio Node (sem dependência nativa extra tipo bcrypt) com parâmetros
 * padrão — suficiente para um PIN curto validado localmente, não exposto à rede.
 */
export function hashPin(pin: string): PinHash {
  validatePinFormat(pin);
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(pin, salt, KEY_LENGTH).toString("hex");
  return { hash, salt };
}

export function verifyPin(pin: string, stored: PinHash): boolean {
  if (!/^\d{4,6}$/.test(pin)) return false;
  const candidate = scryptSync(pin, stored.salt, KEY_LENGTH);
  const expected = Buffer.from(stored.hash, "hex");
  if (candidate.length !== expected.length) return false;
  return timingSafeEqual(candidate, expected);
}

export function validatePinFormat(pin: string): void {
  if (!/^\d{4,6}$/.test(pin)) {
    throw new Error("PIN deve ter de 4 a 6 dígitos numéricos.");
  }
}
