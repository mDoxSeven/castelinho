import { describe, expect, it } from "vitest";
import { crc16, montarPixBRCode } from "./pix";

/** Parser TLV mínimo só pra validar a estrutura nos testes (não é o formato usado pra imprimir). */
function camposTlv(payload: string): Map<string, string> {
  const campos = new Map<string, string>();
  let posicao = 0;
  while (posicao < payload.length - 4) {
    // -4: para antes do CRC final, que não é TLV recursivo aqui
    const id = payload.slice(posicao, posicao + 2);
    const tamanho = Number(payload.slice(posicao + 2, posicao + 4));
    const valor = payload.slice(posicao + 4, posicao + 4 + tamanho);
    campos.set(id, valor);
    posicao += 4 + tamanho;
  }
  return campos;
}

describe("crc16", () => {
  it("bate com o vetor de teste conhecido do CRC-16/CCITT-FALSE", () => {
    // "123456789" -> 0x29B1 é o vetor de referência publicado pra essa variante
    // específica do CRC16 (init 0xFFFF) — diferente do CRC-16/XMODEM (init 0x0000).
    expect(crc16("123456789")).toBe("29B1");
  });
});

describe("montarPixBRCode", () => {
  const entradaBase = {
    chave: "11999998888",
    nomeRecebedor: "Pizzaria Castelinho",
    cidade: "Sao Paulo",
  };

  it("começa com o indicador fixo do EMV QR (000201)", () => {
    expect(montarPixBRCode(entradaBase).startsWith("000201")).toBe(true);
  });

  it("campo 26 (conta Pix) contém a GUI e a chave", () => {
    const campos = camposTlv(montarPixBRCode(entradaBase));
    expect(campos.get("26")).toContain("br.gov.bcb.pix");
    expect(campos.get("26")).toContain("11999998888");
  });

  it("inclui o campo 54 (valor) formatado com 2 casas quando informado", () => {
    const campos = camposTlv(montarPixBRCode({ ...entradaBase, valorCentavos: 6050 }));
    expect(campos.get("54")).toBe("60.50");
  });

  it("omite o campo 54 (valor) quando não informado", () => {
    const campos = camposTlv(montarPixBRCode(entradaBase));
    expect(campos.has("54")).toBe(false);
  });

  it("o CRC dos 4 últimos caracteres bate com o CRC do restante do payload", () => {
    const codigo = montarPixBRCode(entradaBase);
    const semCrc = codigo.slice(0, -4);
    const crcInformado = codigo.slice(-4);
    expect(crcInformado).toBe(crc16(semCrc));
    expect(crcInformado).toMatch(/^[0-9A-F]{4}$/);
  });

  it("remove acentos e maiusculiza nome/cidade (regra do Pix)", () => {
    const campos = camposTlv(
      montarPixBRCode({ ...entradaBase, nomeRecebedor: "Pizzaria São João", cidade: "São Paulo" }),
    );
    expect(campos.get("59")).toBe("PIZZARIA SAO JOAO");
    expect(campos.get("60")).toBe("SAO PAULO");
  });

  it("usa nome padrão quando o recebedor vier vazio", () => {
    const campos = camposTlv(montarPixBRCode({ chave: "chave@pix.com", nomeRecebedor: "", cidade: "" }));
    expect(campos.get("59")).toBe("PIZZARIA CASTELINHO");
  });
});
