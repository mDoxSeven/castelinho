import { describe, expect, it } from "vitest";
import { EscPosBuilder, linhaDuasColunas } from "./escpos";

describe("EscPosBuilder", () => {
  it("sempre inicializa a impressora com ESC @ no início", () => {
    const buffer = new EscPosBuilder().texto("oi").build();
    expect(buffer[0]).toBe(0x1b);
    expect(buffer[1]).toBe(0x40);
  });

  it("negrito liga/desliga com ESC E 1 / ESC E 0", () => {
    const buffer = new EscPosBuilder().negrito(true).negrito(false).build();
    expect(Buffer.from(buffer)).toEqual(
      Buffer.concat([Buffer.from([0x1b, 0x40]), Buffer.from([0x1b, 0x45, 1]), Buffer.from([0x1b, 0x45, 0])]),
    );
  });

  it("tamanho duplo usa GS ! 0x11 (liga) e GS ! 0x00 (desliga)", () => {
    const buffer = new EscPosBuilder().tamanhoDuplo(true).tamanhoDuplo(false).build();
    expect(Buffer.from(buffer)).toEqual(
      Buffer.concat([Buffer.from([0x1b, 0x40]), Buffer.from([0x1d, 0x21, 0x11]), Buffer.from([0x1d, 0x21, 0x00])]),
    );
  });

  it("alinhar mapeia esquerda/centro/direita para ESC a 0/1/2", () => {
    const buffer = new EscPosBuilder().alinhar("centro").alinhar("direita").alinhar("esquerda").build();
    expect(Buffer.from(buffer)).toEqual(
      Buffer.concat([
        Buffer.from([0x1b, 0x40]),
        Buffer.from([0x1b, 0x61, 1]),
        Buffer.from([0x1b, 0x61, 2]),
        Buffer.from([0x1b, 0x61, 0]),
      ]),
    );
  });

  it("cortar emite GS V 1 (corte parcial)", () => {
    const buffer = new EscPosBuilder().cortar().build();
    expect(buffer.subarray(-3)).toEqual(Buffer.from([0x1d, 0x56, 1]));
  });

  it("grava a imagem raster com largura em bytes, altura em pontos e dados intactos", () => {
    const pontos = Buffer.from([0x80, 0x00, 0x1b, 0xff]);
    const buffer = new EscPosBuilder().imagemRaster(2, 2, pontos).texto("Recibo").build();
    expect(buffer.subarray(2, 10)).toEqual(Buffer.from([0x1d, 0x76, 0x30, 0, 2, 0, 2, 0]));
    expect(buffer.subarray(10, 14)).toEqual(pontos);
    expect(buffer.subarray(14).toString("latin1")).toBe("\x1bE\x01Recibo\n");
    expect(() => new EscPosBuilder().imagemRaster(2, 3, pontos)).toThrow(/Dimensões inválidas/);
  });

  it("texto grava a linha seguida de \\n em latin1", () => {
    const buffer = new EscPosBuilder().texto("Pizza Calabresa").build();
    const texto = buffer.toString("latin1");
    expect(texto).toContain("Pizza Calabresa\n");
  });

  it("preserva acentos via latin1", () => {
    const buffer = new EscPosBuilder().texto("Não é possível").build();
    expect(buffer.toString("latin1")).toContain("Não é possível");
  });

  it("qrCode grava os dados exatos e termina no comando de imprimir símbolo", () => {
    const dados = "00020101";
    const buffer = new EscPosBuilder().qrCode(dados).build();
    const texto = buffer.toString("latin1");

    // os bytes dos dados do QR devem estar presentes tal qual (comando "armazenar dados")
    expect(texto).toContain(dados);
    // último comando: GS ( k 03 00 31 51 30 (imprimir símbolo armazenado)
    expect(buffer.subarray(-8)).toEqual(Buffer.from([0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30]));
  });

  it("qrCode usa o tamanho de módulo informado no comando de tamanho", () => {
    const buffer = new EscPosBuilder().qrCode("x", 10).build();
    // GS ( k 03 00 31 43 <tamanho> é o 2º comando, logo após ESC @ (2 bytes) e o de modelo (9 bytes)
    const inicioComandoTamanho = 2 + 9;
    expect(buffer.subarray(inicioComandoTamanho, inicioComandoTamanho + 8)).toEqual(
      Buffer.from([0x1d, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, 10]),
    );
  });
});

describe("linhaDuasColunas", () => {
  it("preenche o espaço entre rótulo e valor até a largura total", () => {
    const linha = linhaDuasColunas("TOTAL", "R$ 60,00", 32);
    expect(linha).toHaveLength(32);
    expect(linha.startsWith("TOTAL")).toBe(true);
    expect(linha.endsWith("R$ 60,00")).toBe(true);
  });

  it("trunca o rótulo quando não cabe, sem estourar a largura", () => {
    const linha = linhaDuasColunas("Pizza Grande - Calabresa/Portuguesa/Quatro Queijos", "R$ 60,00", 32);
    expect(linha.length).toBeLessThanOrEqual(32);
    expect(linha.endsWith("R$ 60,00")).toBe(true);
  });
});
