import { existsSync } from "node:fs";
import { join } from "node:path";
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from "fastify";
import cors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import { criarServidorRealtime } from "@castelinho/realtime";
import {
  abrirComanda,
  adicionarItemPizza,
  adicionarItemProduto,
  autenticarPorPin,
  atualizarStatusItem,
  buscarCardapio,
  buscarComandaAbertaPorMesa,
  buscarComandaComItens,
  buscarConfiguracoesPrecificacao,
  buscarItemPorId,
  buscarMesaPorId,
  buscarPedidoSugeridoPorId,
  cancelarItem,
  criarPedidoSugerido,
  lerConfiguracaoOuPadrao,
  listarComandasAbertas,
  listarComandasProntas,
  listarItensParaKds,
  listarMesas,
  registrarEvento,
  type SqliteDatabase,
} from "@castelinho/db";
import {
  ITEM_STATUS,
  loginInputSchema,
  novoPedidoSugeridoBodySchema,
  type ItemStatus,
  type Usuario,
} from "@castelinho/shared";
import { imprimirItensCozinha } from "./printing";
import { broadcastRealtime, setRealtimeServer } from "./realtime";
import {
  buscarUsuarioSessaoGarcom,
  criarSessaoGarcom,
  encerrarSessaoGarcom,
  tokenBearer,
} from "./garcomSessions";

/**
 * Servidor HTTP + WebSocket local (seção 7.3): base para TV, tablets e
 * segundo caixa se conectarem pela rede, tudo na mesma porta. A TV roda num
 * navegador comum (sem Electron/IPC), então precisa de rotas REST próprias
 * pra ler o estado da cozinha e marcar item como pronto.
 */
export async function startServer(db: SqliteDatabase): Promise<FastifyInstance> {
  const host = lerConfiguracaoOuPadrao(db, "server.host", "0.0.0.0");
  const port = Number(lerConfiguracaoOuPadrao(db, "server.port", "8420"));

  const fastify = Fastify({ logger: false });
  await fastify.register(cors, { origin: true });

  // __dirname aqui é sempre apps/desktop/out/main (onde o electron-vite
  // compila este arquivo) — mais confiável que app.getAppPath(), que varia
  // conforme como o Electron foi invocado.
  const displayDist = join(__dirname, "../../../display/dist");
  if (existsSync(displayDist)) {
    await fastify.register(fastifyStatic, { root: displayDist, prefix: "/display/" });
  } else {
    console.warn(
      `[servidor] Painel de TV não encontrado em ${displayDist}. Rode "npm run build -w apps/display".`,
    );
  }

  fastify.get("/api/health", async () => ({
    status: "ok",
    servico: "castelinho-pdv",
    horario: new Date().toISOString(),
  }));

  fastify.get("/api/kds", async () => listarItensParaKds(db));

  fastify.get("/api/senhas", async () => listarComandasProntas(db));

  // Cardápio pro cliente ler pelo celular ("QR de mesa") — mesmo dado que o
  // caixa já usa via IPC, só exposto por REST pra chegar num navegador comum.
  // Inclui a política de preço (meio a meio, cobrança de borda) porque o
  // celular monta o preview do preço localmente, do mesmo jeito que o caixa.
  fastify.get("/api/cardapio", async () => ({
    ...buscarCardapio(db),
    precificacao: buscarConfiguracoesPrecificacao(db),
  }));

  const usuarioGarcom = (request: FastifyRequest, reply: FastifyReply): Usuario | null => {
    const usuario = buscarUsuarioSessaoGarcom(tokenBearer(request.headers.authorization));
    if (!usuario) reply.code(401).send({ erro: "Sessão expirada. Entre novamente com seu PIN." });
    return usuario;
  };

  fastify.post<{ Body: unknown }>("/api/garcom/login", async (request, reply) => {
    const corpo = loginInputSchema.safeParse(request.body);
    if (!corpo.success) {
      return reply.code(400).send({ erro: corpo.error.issues[0]?.message ?? "PIN inválido." });
    }
    const usuario = autenticarPorPin(db, corpo.data.pin);
    if (!usuario) return reply.code(401).send({ erro: "PIN inválido." });
    if (!["garcom", "gerente", "administrador"].includes(usuario.perfil)) {
      return reply.code(403).send({ erro: "Este usuário não tem acesso ao terminal de garçom." });
    }
    return { ...criarSessaoGarcom(usuario), usuario };
  });

  fastify.post("/api/garcom/logout", async (request) => {
    encerrarSessaoGarcom(tokenBearer(request.headers.authorization));
    return { ok: true };
  });

  fastify.get("/api/garcom/mesas", async (request, reply) => {
    if (!usuarioGarcom(request, reply)) return;
    return {
      mesas: listarMesas(db),
      comandas: listarComandasAbertas(db).filter((comanda) => comanda.tipo === "mesa"),
    };
  });

  fastify.post<{ Params: { id: string } }>("/api/garcom/mesas/:id/abrir", async (request, reply) => {
    const usuario = usuarioGarcom(request, reply);
    if (!usuario) return;
    const mesaId = Number(request.params.id);
    const mesa = Number.isInteger(mesaId) ? buscarMesaPorId(db, mesaId) : null;
    if (!mesa) return reply.code(404).send({ erro: "Mesa não encontrada." });

    try {
      const existente = buscarComandaAbertaPorMesa(db, mesaId);
      const comanda =
        existente ?? abrirComanda(db, { tipo: "mesa", mesaId, usuarioAberturaId: usuario.id });
      if (!existente) broadcastRealtime("comanda.aberta", { comandaId: comanda.id, mesaId });
      return buscarComandaComItens(db, comanda.id);
    } catch (err) {
      return reply.code(400).send({ erro: err instanceof Error ? err.message : "Erro ao abrir a mesa." });
    }
  });

  fastify.get<{ Params: { id: string } }>("/api/garcom/comandas/:id", async (request, reply) => {
    if (!usuarioGarcom(request, reply)) return;
    const comandaId = Number(request.params.id);
    try {
      const comanda = Number.isInteger(comandaId) ? buscarComandaComItens(db, comandaId) : null;
      if (!comanda || comanda.tipo !== "mesa") return reply.code(404).send({ erro: "Comanda não encontrada." });
      return comanda;
    } catch {
      return reply.code(404).send({ erro: "Comanda não encontrada." });
    }
  });

  fastify.post<{ Params: { id: string }; Body: unknown }>(
    "/api/garcom/comandas/:id/itens",
    async (request, reply) => {
      const usuario = usuarioGarcom(request, reply);
      if (!usuario) return;
      const comandaId = Number(request.params.id);
      const corpo = novoPedidoSugeridoBodySchema.safeParse(request.body);
      if (!Number.isInteger(comandaId) || !corpo.success) {
        return reply.code(400).send({
          erro: corpo.success ? "Comanda inválida." : corpo.error.issues[0]?.message ?? "Pedido inválido.",
        });
      }

      try {
        const comanda = buscarComandaComItens(db, comandaId);
        if (comanda.tipo !== "mesa" || comanda.status !== "aberta") throw new Error("A comanda não está aberta.");

        const itensAdicionados = db.transaction(() =>
          corpo.data.itens.map((item) =>
            item.tipo === "pizza"
              ? adicionarItemPizza(db, { ...item, comandaId, criadoPorUsuarioId: usuario.id })
              : adicionarItemProduto(db, { ...item, comandaId, criadoPorUsuarioId: usuario.id }),
          ),
        )();

        for (const item of itensAdicionados) {
          broadcastRealtime("item.lancado", { itemId: item.id, comandaId, usuarioId: usuario.id });
        }

        let impressao;
        try {
          impressao = await imprimirItensCozinha(db, comandaId, itensAdicionados.map((item) => item.id));
        } catch (err) {
          impressao = { impresso: false, mensagem: err instanceof Error ? err.message : "Falha ao imprimir." };
        }

        return { comanda: buscarComandaComItens(db, comandaId), itensAdicionados, impressao };
      } catch (err) {
        return reply.code(400).send({ erro: err instanceof Error ? err.message : "Erro ao lançar o pedido." });
      }
    },
  );

  fastify.post<{ Params: { comandaId: string; itemId: string }; Body: { motivo?: string } }>(
    "/api/garcom/comandas/:comandaId/itens/:itemId/cancelar",
    async (request, reply) => {
      const usuario = usuarioGarcom(request, reply);
      if (!usuario) return;
      const comandaId = Number(request.params.comandaId);
      const itemId = Number(request.params.itemId);
      try {
        const comanda = buscarComandaComItens(db, comandaId);
        const item = buscarItemPorId(db, itemId);
        if (comanda.tipo !== "mesa" || comanda.status !== "aberta" || item.comandaId !== comandaId) {
          throw new Error("Item não pertence a esta comanda aberta.");
        }
        cancelarItem(db, itemId, request.body?.motivo ?? "", usuario.id);
        broadcastRealtime("item.cancelado", { itemId, comandaId, usuarioId: usuario.id });
        return buscarComandaComItens(db, comandaId);
      } catch (err) {
        return reply.code(400).send({ erro: err instanceof Error ? err.message : "Erro ao cancelar o item." });
      }
    },
  );

  fastify.post<{ Params: { id: string } }>("/api/mesas/:id/chamar-garcom", async (request, reply) => {
    const mesaId = Number(request.params.id);
    const mesa = Number.isInteger(mesaId) ? buscarMesaPorId(db, mesaId) : null;
    if (!mesa) {
      return reply.code(404).send({ erro: "Mesa não encontrada." });
    }
    registrarEvento(db, "mesa.chamou_garcom", { mesaId }, null);
    broadcastRealtime("garcom.chamado", { mesaId });
    return { ok: true };
  });

  // Pedido montado pelo cliente no celular (QR de mesa): fica pendente até o
  // caixa aceitar — nunca vira comanda/imprime na cozinha sozinho (seção
  // "pedido via QR"). Validação estrita porque é a única rota pública que
  // aceita um corpo arbitrário.
  fastify.post<{ Params: { id: string }; Body: unknown }>(
    "/api/mesas/:id/pedidos-sugeridos",
    async (request, reply) => {
      const mesaId = Number(request.params.id);
      const mesa = Number.isInteger(mesaId) ? buscarMesaPorId(db, mesaId) : null;
      if (!mesa) {
        return reply.code(404).send({ erro: "Mesa não encontrada." });
      }

      const corpo = novoPedidoSugeridoBodySchema.safeParse(request.body);
      if (!corpo.success) {
        return reply.code(400).send({ erro: corpo.error.issues[0]?.message ?? "Pedido inválido." });
      }

      try {
        const pedido = criarPedidoSugerido(db, { mesaId, itens: corpo.data.itens });
        broadcastRealtime("pedido_sugerido.criado", { pedidoId: pedido.id, mesaId });
        return { ok: true, pedidoId: pedido.id, totalEstimadoCentavos: pedido.totalEstimadoCentavos };
      } catch (err) {
        return reply.code(400).send({ erro: err instanceof Error ? err.message : "Erro inesperado." });
      }
    },
  );

  fastify.get<{ Params: { id: string } }>("/api/pedidos-sugeridos/:id", async (request, reply) => {
    const id = Number(request.params.id);
    const pedido = Number.isInteger(id) ? buscarPedidoSugeridoPorId(db, id) : null;
    if (!pedido) {
      return reply.code(404).send({ erro: "Pedido não encontrado." });
    }
    return { status: pedido.status };
  });

  fastify.post<{ Params: { id: string }; Body: { status: string } }>(
    "/api/kds/itens/:id/status",
    async (request, reply) => {
      const itemId = Number(request.params.id);
      const status = request.body.status;
      if (!Number.isInteger(itemId) || !ITEM_STATUS.includes(status as ItemStatus)) {
        return reply.code(400).send({ erro: "Item ou status inválido." });
      }
      try {
        const item = atualizarStatusItem(db, itemId, status as ItemStatus);
        broadcastRealtime("item.status_mudou", { itemId: item.id, comandaId: item.comandaId });
        return item;
      } catch (err) {
        return reply.code(400).send({ erro: err instanceof Error ? err.message : "Erro inesperado." });
      }
    },
  );

  setRealtimeServer(criarServidorRealtime(fastify.server));

  try {
    await fastify.listen({ host, port });
  } catch (err) {
    // Porta ocupada por outro processo/terminal não deve derrubar o app —
    // hardware e rede falham no dia a dia (seção 14); só registramos o erro.
    console.error(`[servidor] Falha ao subir em ${host}:${port}:`, err);
  }

  return fastify;
}
