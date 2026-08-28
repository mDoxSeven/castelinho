import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./database";
import { abrirComanda, adicionarItemPizza, adicionarItemProduto, cancelarItem } from "./repositories/comandas";
import { criarCliente } from "./repositories/clientes";
import { buscarPedidoDeSempre } from "./repositories/pedidoDeSempre";
import type { SqliteDatabase } from "./index";

function idDoSabor(db: SqliteDatabase, nome: string): number {
  return (db.prepare("SELECT id FROM sabores WHERE nome = ?").get(nome) as { id: number }).id;
}

function idDoTamanho(db: SqliteDatabase, codigo: string): number {
  return (db.prepare("SELECT id FROM tamanhos WHERE codigo = ?").get(codigo) as { id: number }).id;
}

function idDoAdministrador(db: SqliteDatabase): number {
  return (db.prepare("SELECT id FROM usuarios WHERE nome = 'Admin Castelinho'").get() as { id: number }).id;
}

describe("buscarPedidoDeSempre (seção 6, item 4)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;
  let clienteId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
    clienteId = criarCliente(db, { nome: "Zé da Pizza", telefone: "(11) 91234-5678" }).id;
  });

  it("cliente sem histórico não tem 'de sempre'", () => {
    expect(buscarPedidoDeSempre(db, clienteId)).toBeNull();
  });

  it("um único pedido no histórico ainda não vira 'de sempre'", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", clienteId, usuarioAberturaId: usuarioId });
    adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });

    expect(buscarPedidoDeSempre(db, clienteId)).toBeNull();
  });

  it("mesma pizza pedida 2x vira o 'de sempre', pronta pra relançar", () => {
    for (let i = 0; i < 2; i++) {
      const comanda = abrirComanda(db, { tipo: "balcao", clienteId, usuarioAberturaId: usuarioId });
      adicionarItemPizza(db, {
        comandaId: comanda.id,
        tamanhoId: idDoTamanho(db, "media"),
        saborIds: [idDoSabor(db, "Mussarela")],
        criadoPorUsuarioId: usuarioId,
      });
    }

    const resultado = buscarPedidoDeSempre(db, clienteId);
    expect(resultado?.vezes).toBe(2);
    expect(resultado?.itens).toEqual([
      { tipo: "pizza", tamanhoId: idDoTamanho(db, "media"), saborIds: [idDoSabor(db, "Mussarela")], bordaId: undefined, adicionalIds: undefined },
    ]);
  });

  it("escolhe a combinação mais repetida quando o cliente varia o pedido", () => {
    for (let i = 0; i < 3; i++) {
      const comanda = abrirComanda(db, { tipo: "balcao", clienteId, usuarioAberturaId: usuarioId });
      adicionarItemPizza(db, {
        comandaId: comanda.id,
        tamanhoId: idDoTamanho(db, "media"),
        saborIds: [idDoSabor(db, "Mussarela")],
        criadoPorUsuarioId: usuarioId,
      });
    }
    const comandaDiferente = abrirComanda(db, { tipo: "balcao", clienteId, usuarioAberturaId: usuarioId });
    adicionarItemPizza(db, {
      comandaId: comandaDiferente.id,
      tamanhoId: idDoTamanho(db, "grande"),
      saborIds: [idDoSabor(db, "Calabresa")],
      criadoPorUsuarioId: usuarioId,
    });

    const resultado = buscarPedidoDeSempre(db, clienteId);
    expect(resultado?.vezes).toBe(3);
    expect(resultado?.itens[0]).toMatchObject({ tamanhoId: idDoTamanho(db, "media") });
  });

  it("item cancelado não conta pra formar a assinatura do pedido", () => {
    const comanda1 = abrirComanda(db, { tipo: "balcao", clienteId, usuarioAberturaId: usuarioId });
    const item1 = adicionarItemPizza(db, {
      comandaId: comanda1.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });
    const produto = db.prepare("SELECT id FROM produtos WHERE nome = 'Coca-Cola Lata 350ml'").get() as {
      id: number;
    };
    adicionarItemProduto(db, {
      comandaId: comanda1.id,
      produtoId: produto.id,
      tamanhoId: idDoTamanho(db, "unico"),
      criadoPorUsuarioId: usuarioId,
    });
    cancelarItem(db, item1.id, "cliente desistiu", usuarioId);

    const comanda2 = abrirComanda(db, { tipo: "balcao", clienteId, usuarioAberturaId: usuarioId });
    adicionarItemProduto(db, {
      comandaId: comanda2.id,
      produtoId: produto.id,
      tamanhoId: idDoTamanho(db, "unico"),
      criadoPorUsuarioId: usuarioId,
    });

    // Sem a pizza cancelada, os dois pedidos viram "só a Coca" — bate a assinatura.
    const resultado = buscarPedidoDeSempre(db, clienteId);
    expect(resultado?.vezes).toBe(2);
    expect(resultado?.itens).toEqual([{ tipo: "produto", produtoId: produto.id, tamanhoId: idDoTamanho(db, "unico"), quantidade: 1, adicionalIds: undefined }]);
  });

  it("pedidos de outro cliente não entram na conta", () => {
    const outroCliente = criarCliente(db, { nome: "Outro Cliente", telefone: "(11) 99999-0000" });
    for (let i = 0; i < 2; i++) {
      const comanda = abrirComanda(db, { tipo: "balcao", clienteId: outroCliente.id, usuarioAberturaId: usuarioId });
      adicionarItemPizza(db, {
        comandaId: comanda.id,
        tamanhoId: idDoTamanho(db, "media"),
        saborIds: [idDoSabor(db, "Mussarela")],
        criadoPorUsuarioId: usuarioId,
      });
    }

    expect(buscarPedidoDeSempre(db, clienteId)).toBeNull();
  });
});
