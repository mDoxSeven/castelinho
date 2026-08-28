import { createServer, type Server } from "node:http";
import { WebSocket } from "ws";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { criarServidorRealtime, type RealtimeServer } from "./server";

describe("criarServidorRealtime", () => {
  let httpServer: Server;
  let realtime: RealtimeServer;
  let porta: number;

  beforeEach(async () => {
    httpServer = createServer();
    await new Promise<void>((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
    const endereco = httpServer.address();
    porta = typeof endereco === "object" && endereco != null ? endereco.port : 0;
    realtime = criarServidorRealtime(httpServer);
  });

  afterEach(async () => {
    realtime.fechar();
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  });

  function conectarCliente(): Promise<WebSocket> {
    return new Promise((resolve) => {
      const ws = new WebSocket(`ws://127.0.0.1:${porta}/ws`);
      ws.once("open", () => resolve(ws));
    });
  }

  it("entrega o evento pra todos os clientes conectados", async () => {
    const clienteA = await conectarCliente();
    const clienteB = await conectarCliente();

    const mensagemA = new Promise((resolve) => clienteA.once("message", (dado) => resolve(JSON.parse(dado.toString()))));
    const mensagemB = new Promise((resolve) => clienteB.once("message", (dado) => resolve(JSON.parse(dado.toString()))));

    realtime.broadcast("item.lancado", { comandaId: 42, itemId: 7 });

    const [recebidoA, recebidoB] = await Promise.all([mensagemA, mensagemB]);
    expect(recebidoA).toMatchObject({ tipo: "item.lancado", comandaId: 42, itemId: 7 });
    expect(recebidoB).toMatchObject({ tipo: "item.lancado", comandaId: 42, itemId: 7 });

    clienteA.close();
    clienteB.close();
  });

  it("conta clientes conectados e desconta ao fechar", async () => {
    expect(realtime.clientesConectados()).toBe(0);
    const cliente = await conectarCliente();
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(realtime.clientesConectados()).toBe(1);

    const fechou = new Promise<void>((resolve) => cliente.once("close", () => resolve()));
    cliente.close();
    await fechou;
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(realtime.clientesConectados()).toBe(0);
  });
});
