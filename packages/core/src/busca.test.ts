import { describe, expect, it } from "vitest";
import { correspondeComTolerancia, distanciaLevenshtein, normalizarTexto } from "./busca";

describe("normalizarTexto", () => {
  it("tira acento e caixa", () => {
    expect(normalizarTexto("Calabresa")).toBe("calabresa");
    expect(normalizarTexto("Açaí")).toBe("acai");
    expect(normalizarTexto("Pão de Alho")).toBe("pao de alho");
  });

  it("tira espaço nas pontas", () => {
    expect(normalizarTexto("  Mussarela  ")).toBe("mussarela");
  });
});

describe("distanciaLevenshtein", () => {
  it("string igual tem distância 0", () => {
    expect(distanciaLevenshtein("calabresa", "calabresa")).toBe(0);
  });

  it("uma substituição conta 1", () => {
    expect(distanciaLevenshtein("calabresa", "calabreza")).toBe(1);
  });

  it("inserção/remoção conta certo", () => {
    expect(distanciaLevenshtein("mussarela", "mussarel")).toBe(1);
    expect(distanciaLevenshtein("", "abc")).toBe(3);
  });
});

describe("correspondeComTolerancia", () => {
  it("bate substring normal (busca parcial)", () => {
    expect(correspondeComTolerancia("Calabresa", "calabr")).toBe(true);
    expect(correspondeComTolerancia("Calabresa", "resa")).toBe(true);
  });

  it("ignora acento e caixa na busca", () => {
    expect(correspondeComTolerancia("Açaí", "acai")).toBe(true);
  });

  it("pega erro de digitação: calabreza → Calabresa", () => {
    expect(correspondeComTolerancia("Calabresa", "calabreza")).toBe(true);
  });

  it("não confunde sabores parecidos mas diferentes", () => {
    expect(correspondeComTolerancia("Calabresa", "portuguesa")).toBe(false);
    expect(correspondeComTolerancia("Quatro Queijos", "calabresa")).toBe(false);
  });

  it("busca vazia bate tudo", () => {
    expect(correspondeComTolerancia("Calabresa", "")).toBe(true);
    expect(correspondeComTolerancia("Calabresa", "   ")).toBe(true);
  });

  it("compara palavra a palavra em nome composto", () => {
    expect(correspondeComTolerancia("Quatro Queijos", "queijoz")).toBe(true);
  });
});
