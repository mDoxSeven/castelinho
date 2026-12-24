import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./database";
import { abrirComanda, buscarComandaAbertaPorMesa, buscarComandaComItens } from "./repositories/comandas";
import { buscarMesaPorId, listarMesas } from "./repositories/mesas";
import {
  aceitarPedidoSugerido,
  buscarPedidoSugeridoPorId,
  criarPedidoSugerido,
  listarPedidosSugeridosPendentes,
  recusarPedidoSugerido,
} from "./repositories/pedidosSugeridos";
import type { ItemSugeridoInput } from "@castelinho/shared";
import type { SqliteDatabase } from "./index";

function idDoAdministrador(db: SqliteDatabase): number {
  return (db.prepare("SELECT id FROM usuarios WHERE nome = 'Admin Castelinho'").get() as { id: number }).id;
}

function idDoSabor(db: SqliteDatabase, nome: string): number {
  return (db.prepare("SELECT id FROM sabores WHERE nome = ?").get(nome) as { id: number }).id;
}

function idDoTamanho(db: SqliteDatabase, codigo: string): number {
  return (db.prepare("SELECT id FROM tamanhos WHERE codigo = ?").get(codigo) as { id: number }).id;
}

function idDoProduto(db: SqliteDatabase, nome: string): number {
  return (db.prepare("SELECT id FROM produtos WHERE nome = ?").get(nome) as { id: number }).id;
}

describe("pedidos sugeridos (pedido via QR da mesa)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;
  let mesaId: number;
  let tamanhoGrande: number;
  let mussarela: number;
  let calabresa: number;
  let coca: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
    mesaId = listarMesas(db)[0].id;
    tamanhoGrande = idDoTamanho(db, "grande");
    mussarela = idDoSabor(db, "Mussarela");
    calabresa = idDoSabor(db, "Calabresa");
    coca = idDoProduto(db, "Coca-Cola Lata 350ml");
  });

  function pizzaMussarelaCalabresa(): ItemSugeridoInput {
    return { tipo: "pizza", tamanhoId: tamanhoGrande, saborIds: [mussarela, calabresa] };
  }

  it("cria pedido pendente com total calculado pelo servidor, não confiando em nada do cliente", () => {
    const pedido = criarPedidoSugerido(db, { mesaId, itens: [pizzaMussarelaCalabresa()] });
    expect(pedido.status).toBe("pendente");
    expect(pedido.totalEstimadoCentavos).toBeGreaterThan(0);
    expect(pedido.mesaId).toBe(mesaId);
    expect(pedido.itens).toHaveLength(1);
  });

  it("soma preço de múltiplos itens (pizza + produto com quantidade)", () => {
    const pedido = criarPedidoSugerido(db, {
      mesaId,
      itens: [pizzaMussarelaCalabresa(), { tipo: "produto", produtoId: coca, tamanhoId: idDoTamanho(db, "unico"), quantidade: 2 }],
    });

    const soPizza = criarPedidoSugerido(db, { mesaId, itens: [pizzaMussarelaCalabresa()] });
    const precoUnitCoca = db
      .prepare("SELECT preco_centavos FROM produto_preco WHERE produto_id = ?")
      .get(coca) as { preco_centavos: number };

    expect(pedido.totalEstimadoCentavos).toBe(soPizza.totalEstimadoCentavos + precoUnitCoca.preco_centavos * 2);
  });

  it("rejeita mesa inexistente, pedido vazio e pizza com mais de 4 sabores", () => {
    expect(() => criarPedidoSugerido(db, { mesaId: 999999, itens: [pizzaMussarelaCalabresa()] })).toThrow(
      /mesa/i,
    );
    expect(() => criarPedidoSugerido(db, { mesaId, itens: [] })).toThrow(/vazio/i);

    const outrosSabores = db
      .prepare("SELECT id FROM sabores WHERE nome NOT IN ('Mussarela','Calabresa') LIMIT 3")
      .all() as Array<{ id: number }>;
    expect(() =>
      criarPedidoSugerido(db, {
        mesaId,
        itens: [
          {
            tipo: "pizza",
            tamanhoId: tamanhoGrande,
            saborIds: [mussarela, calabresa, ...outrosSabores.map((s) => s.id)],
          },
        ],
      }),
    ).toThrow(/4 sabores/i);
  });

  it("lista só pendentes, em ordem de chegada", () => {
    const p1 = criarPedidoSugerido(db, { mesaId, itens: [pizzaMussarelaCalabresa()] });
    const p2 = criarPedidoSugerido(db, { mesaId, itens: [pizzaMussarelaCalabresa()] });
    recusarPedidoSugerido(db, p1.id, usuarioId);

    const pendentes = listarPedidosSugeridosPendentes(db);
    expect(pendentes.map((p) => p.id)).toEqual([p2.id]);
  });

  it("aceitar abre a comanda da mesa (se não houver uma aberta) e lança os itens de verdade", () => {
    expect(buscarComandaAbertaPorMesa(db, mesaId)).toBeNull();

    const pedido = criarPedidoSugerido(db, { mesaId, itens: [pizzaMussarelaCalabresa()] });
    const resultado = aceitarPedidoSugerido(db, pedido.id, usuarioId);

    expect(resultado.itens).toHaveLength(1);
    expect(resultado.itens[0].tipo).toBe("pizza");

    const comanda = buscarComandaComItens(db, resultado.comandaId);
    expect(comanda.mesaId).toBe(mesaId);
    expect(comanda.itens).toHaveLength(1);
    expect(comanda.totalCentavos).toBe(pedido.totalEstimadoCentavos);

    const respondido = buscarPedidoSugeridoPorId(db, pedido.id)!;
    expect(respondido.status).toBe("aceito");
    expect(respondido.respondidoEm).not.toBeNull();

    // Some da fila de pendentes.
    expect(listarPedidosSugeridosPendentes(db)).toHaveLength(0);
  });

  it("aceitar reaproveita a comanda já aberta da mesa, em vez de abrir outra", () => {
    const comandaExistente = abrirComanda(db, { tipo: "mesa", mesaId, usuarioAberturaId: usuarioId });
    const pedido = criarPedidoSugerido(db, { mesaId, itens: [pizzaMussarelaCalabresa()] });

    const resultado = aceitarPedidoSugerido(db, pedido.id, usuarioId);

    expect(resultado.comandaId).toBe(comandaExistente.id);
    expect(buscarMesaPorId(db, mesaId)?.status).toBe("ocupada");
  });

  it("confere a disponibilidade novamente ao aceitar e preserva o pedido pendente", () => {
    const pedido = criarPedidoSugerido(db, { mesaId, itens: [pizzaMussarelaCalabresa()] });
    db.prepare("UPDATE sabores SET disponivel_hoje = 0 WHERE id = ?").run(calabresa);
    expect(() => aceitarPedidoSugerido(db, pedido.id, usuarioId)).toThrow(/indisponível/);
    expect(buscarComandaAbertaPorMesa(db, mesaId)).toBeNull();
    expect(buscarPedidoSugeridoPorId(db, pedido.id)?.status).toBe("pendente");
  });

  it("aceitar ou recusar de novo um pedido já respondido rejeita", () => {
    const pedido = criarPedidoSugerido(db, { mesaId, itens: [pizzaMussarelaCalabresa()] });
    recusarPedidoSugerido(db, pedido.id, usuarioId);

    expect(buscarPedidoSugeridoPorId(db, pedido.id)!.status).toBe("recusado");
    expect(() => recusarPedidoSugerido(db, pedido.id, usuarioId)).toThrow(/já foi respondido/i);
    expect(() => aceitarPedidoSugerido(db, pedido.id, usuarioId)).toThrow(/já foi respondido/i);
  });

  it("recusar não cria comanda nem item nenhum", () => {
    const pedido = criarPedidoSugerido(db, { mesaId, itens: [pizzaMussarelaCalabresa()] });
    recusarPedidoSugerido(db, pedido.id, usuarioId);
    expect(buscarComandaAbertaPorMesa(db, mesaId)).toBeNull();
  });
});
