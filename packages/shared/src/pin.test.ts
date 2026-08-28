import { describe, expect, it } from "vitest";
import { hashPin, verifyPin } from "./pin";

describe("hashPin / verifyPin", () => {
  it("aceita o PIN correto", () => {
    const stored = hashPin("1234");
    expect(verifyPin("1234", stored)).toBe(true);
  });

  it("rejeita PIN incorreto", () => {
    const stored = hashPin("1234");
    expect(verifyPin("9999", stored)).toBe(false);
  });

  it("gera salt diferente a cada chamada, mesmo com o mesmo PIN", () => {
    const a = hashPin("123456");
    const b = hashPin("123456");
    expect(a.salt).not.toBe(b.salt);
    expect(a.hash).not.toBe(b.hash);
  });

  it("rejeita PIN fora do formato de 4 a 6 dígitos", () => {
    expect(() => hashPin("123")).toThrow();
    expect(() => hashPin("1234567")).toThrow();
    expect(() => hashPin("abcd")).toThrow();
  });
});
