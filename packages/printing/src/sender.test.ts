import { createServer, type Server } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { enviarParaImpressoraRede } from "./sender";

describe("enviarParaImpressoraRede", () => {
  let servidor: Server | null = null;

  afterEach(async () => {
    if (servidor) {
      await new Promise<void>((resolve) => servidor?.close(() => resolve()));
      servidor = null;
    }
  });

  function subirServidorDeTeste(): Promise<{ porta: number; recebido: Promise<Buffer> }> {
    return new Promise((resolveServidor) => {
      let recebidoResolve!: (buffer: Buffer) => void;
      const recebido = new Promise<Buffer>((resolve) => {
        recebidoResolve = resolve;
      });

      servidor = createServer((socket) => {
        const partes: Buffer[] = [];
        socket.on("data", (dado) => partes.push(dado));
        socket.on("end", () => recebidoResolve(Buffer.concat(partes)));
      });

      servidor.listen(0, "127.0.0.1", () => {
        const endereco = servidor?.address();
        const porta = typeof endereco === "object" && endereco != null ? endereco.port : 0;
        resolveServidor({ porta, recebido });
      });
    });
  }

  it("conecta, envia os bytes exatos e resolve ok", async () => {
    const { porta, recebido } = await subirServidorDeTeste();
    const dados = Buffer.from([0x1b, 0x40, 0x48, 0x69]); // ESC @ + "Hi"

    const resultado = await enviarParaImpressoraRede("127.0.0.1", porta, dados);

    expect(resultado.ok).toBe(true);
    servidor?.close();
    const recebidoBuffer = await recebido;
    expect(recebidoBuffer).toEqual(dados);
  });

  it("nunca rejeita — resolve com ok:false quando não há impressora ouvindo na porta", async () => {
    // Porta improvável de ter algo ouvindo; connection refused é síncrono o
    // bastante pra não precisar de timeout longo no teste.
    const resultado = await enviarParaImpressoraRede("127.0.0.1", 1, Buffer.from("x"), 2000);
    expect(resultado.ok).toBe(false);
    expect(resultado.erro).toBeTruthy();
  });
});
