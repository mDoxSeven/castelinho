import { createServer, type Server } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { calcularFaixaSubRede, escanearImpressorasNaRede } from "./discovery";

describe("calcularFaixaSubRede", () => {
  it("gera os 254 hosts da faixa /24 a partir do IP local", () => {
    const faixa = calcularFaixaSubRede("192.168.0.7");
    expect(faixa).toHaveLength(254);
    expect(faixa[0]).toBe("192.168.0.1");
    expect(faixa.at(-1)).toBe("192.168.0.254");
  });

  it("retorna vazio pra entrada que não é um IPv4 válido", () => {
    expect(calcularFaixaSubRede("não-é-ip")).toEqual([]);
  });
});

describe("escanearImpressorasNaRede", () => {
  let servidor: Server | null = null;

  afterEach(async () => {
    if (servidor) {
      await new Promise<void>((resolve) => servidor?.close(() => resolve()));
      servidor = null;
    }
  });

  function subirServidorDeTeste(): Promise<number> {
    return new Promise((resolve) => {
      servidor = createServer((socket) => socket.end());
      servidor.listen(0, "127.0.0.1", () => {
        const endereco = servidor?.address();
        resolve(typeof endereco === "object" && endereco != null ? endereco.port : 0);
      });
    });
  }

  it("encontra o host com a porta aberta, na lista explícita de IPs", async () => {
    const porta = await subirServidorDeTeste();

    const encontrados = await escanearImpressorasNaRede({
      ips: ["127.0.0.1"],
      porta,
      timeoutMs: 1000,
    });

    expect(encontrados).toEqual([{ host: "127.0.0.1", origem: "rede" }]);
  });

  it("não retorna nada quando a porta está fechada em todos os IPs testados", async () => {
    const encontrados = await escanearImpressorasNaRede({
      ips: ["127.0.0.1"],
      porta: 1, // porta praticamente garantida de não ter nada ouvindo
      timeoutMs: 1000,
    });

    expect(encontrados).toEqual([]);
  });

  it("com lista de ips vazia, não escaneia nada e resolve rápido", async () => {
    const encontrados = await escanearImpressorasNaRede({ ips: [] });
    expect(encontrados).toEqual([]);
  });
});
