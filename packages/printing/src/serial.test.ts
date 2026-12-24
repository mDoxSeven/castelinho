import { describe, expect, it } from "vitest";
import { enviarParaImpressoraSerial, listarPortasSeriais, portasDoRegistro } from "./serial";

describe("listarPortasSeriais", () => {
  it("reconhece a COM4 do Windows e ordena as portas sem duplicar", () => {
    expect(portasDoRegistro("USBSerial REG_SZ COM12\nDaruma REG_SZ COM4\nOutra REG_SZ COM4").map(p=>p.caminho)).toEqual(["COM4","COM12"]);
  });
  it("resolve com uma lista (vazia se não há porta COM na máquina) sem lançar", async () => {
    const portas = await listarPortasSeriais();
    expect(Array.isArray(portas)).toBe(true);
  });
});

describe("enviarParaImpressoraSerial", () => {
  it("nunca rejeita — resolve com ok:false quando a porta não existe", async () => {
    const resultado = await enviarParaImpressoraSerial("COM_INEXISTENTE_99", Buffer.from("x"), 2000);
    expect(resultado.ok).toBe(false);
    expect(resultado.erro).toBeTruthy();
  });
});
