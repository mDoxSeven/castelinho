import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./database";
import {
  abrirComanda,
  adicionarItemPizza,
  adicionarItemProduto,
  atualizarStatusItem,
  buscarComandaAbertaPorMesa,
  buscarComandaComItens,
  cancelarItem,
  fecharComanda,
  listarAlertasOperacionais,
  listarPagamentosPorComanda,
  verificarPedidoDuplicado,
} from "./repositories/comandas";
import { abrirCaixa } from "./repositories/caixa";
import { enfileirarImpressao, marcarFalhou } from "./repositories/filaImpressao";
import { salvarImpressora } from "./repositories/impressoras";
import type { SqliteDatabase } from "./index";

function idDoSabor(db: SqliteDatabase, nome: string): number {
  const row = db.prepare("SELECT id FROM sabores WHERE nome = ?").get(nome) as { id: number };
  return row.id;
}

function idDoTamanho(db: SqliteDatabase, codigo: string): number {
  const row = db.prepare("SELECT id FROM tamanhos WHERE codigo = ?").get(codigo) as { id: number };
  return row.id;
}

function idDaBorda(db: SqliteDatabase, nome: string): number {
  const row = db.prepare("SELECT id FROM bordas WHERE nome = ?").get(nome) as { id: number };
  return row.id;
}

function idDoAdministrador(db: SqliteDatabase): number {
  const row = db.prepare("SELECT id FROM usuarios WHERE nome = 'Admin Castelinho'").get() as {
    id: number;
  };
  return row.id;
}

describe("comandas", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  it("abre comanda de mesa e marca a mesa como ocupada", () => {
    const comanda = abrirComanda(db, { tipo: "mesa", mesaId: 1, usuarioAberturaId: usuarioId });
    expect(comanda.status).toBe("aberta");
    expect(comanda.mesaId).toBe(1);

    const mesa = db.prepare("SELECT status FROM mesas WHERE id = 1").get() as { status: string };
    expect(mesa.status).toBe("ocupada");

    expect(buscarComandaAbertaPorMesa(db, 1)?.id).toBe(comanda.id);
  });

  it("exige mesa para comanda do tipo mesa", () => {
    expect(() => abrirComanda(db, { tipo: "mesa", usuarioAberturaId: usuarioId })).toThrow();
  });

  it("critério de aceite: pizza grande meio calabresa / meio portuguesa, borda catupiry, sem cebola", () => {
    const comanda = abrirComanda(db, { tipo: "mesa", mesaId: 2, usuarioAberturaId: usuarioId });

    const item = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "grande"),
      saborIds: [idDoSabor(db, "Calabresa"), idDoSabor(db, "Portuguesa")],
      bordaId: idDaBorda(db, "Catupiry"),
      observacoes: ["sem cebola"],
      criadoPorUsuarioId: usuarioId,
    });

    // Calabresa e Portuguesa são "tradicional" no seed: 4800 cada, proporcional = 4800; + borda 1200
    expect(item.precoUnitarioCentavos).toBe(6000);
    expect(item.sabores.map((s) => s.nome).sort()).toEqual(["Calabresa", "Portuguesa"]);
    expect(item.sabores.every((s) => s.fracao === 0.5)).toBe(true);
    expect(item.bordaNome).toBe("Catupiry");
    expect(item.observacoes).toEqual(["sem cebola"]);
    expect(item.status).toBe("pendente");

    const comandaComItens = buscarComandaComItens(db, comanda.id);
    expect(comandaComItens.totalCentavos).toBe(6000);
  });

  it("rejeita sabor sem preço para o tamanho (ids inválidos)", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    expect(() =>
      adicionarItemPizza(db, {
        comandaId: comanda.id,
        tamanhoId: idDoTamanho(db, "grande"),
        saborIds: [999999],
        criadoPorUsuarioId: usuarioId,
      }),
    ).toThrow();
  });

  it("lança produto de catálogo (bebida) com adicionais somando ao preço", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const produto = db.prepare("SELECT id FROM produtos WHERE nome = 'Coca-Cola Lata 350ml'").get() as {
      id: number;
    };

    const item = adicionarItemProduto(db, {
      comandaId: comanda.id,
      produtoId: produto.id,
      tamanhoId: idDoTamanho(db, "unico"),
      quantidade: 2,
      criadoPorUsuarioId: usuarioId,
    });

    expect(item.precoUnitarioCentavos).toBe(600); // R$ 6,00
    expect(item.quantidade).toBe(2);

    const comandaComItens = buscarComandaComItens(db, comanda.id);
    expect(comandaComItens.totalCentavos).toBe(1200); // 600 x 2
  });

  it("cancelar item exige motivo e some do total, mas mantém o registro", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const item = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });

    expect(() => cancelarItem(db, item.id, "", usuarioId)).toThrow();

    cancelarItem(db, item.id, "Cliente desistiu", usuarioId);

    const comandaComItens = buscarComandaComItens(db, comanda.id);
    expect(comandaComItens.totalCentavos).toBe(0);
    const itemCancelado = comandaComItens.itens.find((i) => i.id === item.id)!;
    expect(itemCancelado.canceladoMotivo).toBe("Cliente desistiu");
  });

  it("não permite cancelar item já entregue", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const item = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });
    db.prepare("UPDATE comanda_itens SET status = 'entregue' WHERE id = ?").run(item.id);

    expect(() => cancelarItem(db, item.id, "Motivo qualquer", usuarioId)).toThrow();
  });
});

describe("verificarPedidoDuplicado", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  it("acusa a mesma pizza lançada de novo na mesma comanda, logo em seguida", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const tamanhoId = idDoTamanho(db, "grande");
    const saborIds = [idDoSabor(db, "Mussarela")];
    adicionarItemPizza(db, { comandaId: comanda.id, tamanhoId, saborIds, criadoPorUsuarioId: usuarioId });

    expect(verificarPedidoDuplicado(db, { comandaId: comanda.id, tipo: "pizza", tamanhoId, saborIds })).toBe(
      true,
    );
  });

  it("não acusa pizza com sabor diferente", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const tamanhoId = idDoTamanho(db, "grande");
    adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId,
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });

    expect(
      verificarPedidoDuplicado(db, {
        comandaId: comanda.id,
        tipo: "pizza",
        tamanhoId,
        saborIds: [idDoSabor(db, "Calabresa")],
      }),
    ).toBe(false);
  });

  it("não acusa se o item igual anterior foi cancelado", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const tamanhoId = idDoTamanho(db, "grande");
    const saborIds = [idDoSabor(db, "Mussarela")];
    const item = adicionarItemPizza(db, { comandaId: comanda.id, tamanhoId, saborIds, criadoPorUsuarioId: usuarioId });
    cancelarItem(db, item.id, "Errei ao lançar", usuarioId);

    expect(verificarPedidoDuplicado(db, { comandaId: comanda.id, tipo: "pizza", tamanhoId, saborIds })).toBe(
      false,
    );
  });

  it("acusa o mesmo produto com os mesmos adicionais lançado de novo", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const produto = db.prepare("SELECT id FROM produtos WHERE nome = 'Coca-Cola Lata 350ml'").get() as {
      id: number;
    };
    const tamanhoId = idDoTamanho(db, "unico");
    adicionarItemProduto(db, {
      comandaId: comanda.id,
      produtoId: produto.id,
      tamanhoId,
      criadoPorUsuarioId: usuarioId,
    });

    expect(
      verificarPedidoDuplicado(db, { comandaId: comanda.id, tipo: "produto", tamanhoId, produtoId: produto.id }),
    ).toBe(true);
  });

  it("nunca compara pizza com produto entre si", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const produto = db.prepare("SELECT id FROM produtos WHERE nome = 'Coca-Cola Lata 350ml'").get() as {
      id: number;
    };
    const tamanhoUnico = idDoTamanho(db, "unico");
    adicionarItemProduto(db, {
      comandaId: comanda.id,
      produtoId: produto.id,
      tamanhoId: tamanhoUnico,
      criadoPorUsuarioId: usuarioId,
    });

    expect(
      verificarPedidoDuplicado(db, {
        comandaId: comanda.id,
        tipo: "pizza",
        tamanhoId: tamanhoUnico,
        saborIds: [produto.id],
      }),
    ).toBe(false);
  });
});

describe("listarAlertasOperacionais", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  /** Empurra `created_at`/`updated_at`/`aberta_em` pro passado, simulando o tempo passando sem precisar esperar de verdade. */
  function voltarNoTempo(tabela: string, id: number, minutosAtras: number, colunas: string[]): void {
    const iso = new Date(Date.now() - minutosAtras * 60_000).toISOString().replace("Z", "000Z");
    for (const coluna of colunas) {
      db.prepare(`UPDATE ${tabela} SET ${coluna} = ? WHERE id = ?`).run(iso, id);
    }
  }

  it("acusa comanda sem nenhum item lançado há mais de 40 minutos (usa aberta_em)", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    voltarNoTempo("comandas", comanda.id, 45, ["aberta_em"]);

    const alertas = listarAlertasOperacionais(db);
    expect(alertas.comandasEsquecidas.map((a) => a.comandaId)).toContain(comanda.id);
    expect(alertas.comandasEsquecidas.find((a) => a.comandaId === comanda.id)?.minutosParada).toBeGreaterThanOrEqual(
      45,
    );
  });

  it("não acusa comanda recente", () => {
    abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    expect(listarAlertasOperacionais(db).comandasEsquecidas).toEqual([]);
  });

  it("usa o último item lançado (não a abertura) pra decidir se está esquecida", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    voltarNoTempo("comandas", comanda.id, 60, ["aberta_em"]); // comanda velha...

    const item = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    }); // ...mas item lançado agora mesmo

    expect(item).toBeTruthy();
    expect(listarAlertasOperacionais(db).comandasEsquecidas).toEqual([]);
  });

  it("acusa item pronto não retirado há mais de 10 minutos, com a descrição certa", () => {
    const comanda = abrirComanda(db, { tipo: "mesa", mesaId: 4, usuarioAberturaId: usuarioId });
    const item = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "grande"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });
    atualizarStatusItem(db, item.id, "em_preparo", usuarioId);
    atualizarStatusItem(db, item.id, "pronto", usuarioId);
    voltarNoTempo("comanda_itens", item.id, 12, ["updated_at"]);

    const alertas = listarAlertasOperacionais(db);
    expect(alertas.itensProntosParados).toHaveLength(1);
    expect(alertas.itensProntosParados[0]).toMatchObject({
      itemId: item.id,
      mesaId: 4,
      mesaNumero: 4,
      descricao: "Pizza Grande - Mussarela",
    });
    expect(alertas.itensProntosParados[0].minutosParado).toBeGreaterThanOrEqual(12);
  });

  it("não acusa item pronto retirado há pouco tempo, nem item já entregue", () => {
    const comanda = abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    const item = adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });
    atualizarStatusItem(db, item.id, "em_preparo", usuarioId);
    atualizarStatusItem(db, item.id, "pronto", usuarioId);

    expect(listarAlertasOperacionais(db).itensProntosParados).toEqual([]);

    voltarNoTempo("comanda_itens", item.id, 15, ["updated_at"]);
    atualizarStatusItem(db, item.id, "entregue", usuarioId);
    expect(listarAlertasOperacionais(db).itensProntosParados).toEqual([]);
  });

  it("acusa impressão da cozinha que esgotou as tentativas, com o número da mesa (seção 6, item 12)", () => {
    const comanda = abrirComanda(db, { tipo: "mesa", mesaId: 3, usuarioAberturaId: usuarioId });
    const impressoraId = salvarImpressora(db, {
      destino: "cozinha",
      nome: "Cozinha",
      tipoConexao: "rede",
      host: "127.0.0.1",
      porta: 9100,
    }).id;
    const jobId = enfileirarImpressao(db, {
      impressoraId,
      comandaId: comanda.id,
      tipo: "cozinha",
      conteudo: Buffer.from("x"),
    });
    marcarFalhou(db, jobId, "falha 1");
    marcarFalhou(db, jobId, "falha 2");
    marcarFalhou(db, jobId, "impressora sem papel");

    const alertas = listarAlertasOperacionais(db);
    expect(alertas.impressoesFalhas).toEqual([
      {
        jobId,
        comandaId: comanda.id,
        tipo: "mesa",
        mesaId: 3,
        mesaNumero: 3,
        tentativas: 3,
        ultimoErro: "impressora sem papel",
      },
    ]);
  });
});

describe("fecharComanda", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  /** Coca-Cola Lata 350ml custa 600 centavos no seed (tamanho "unico"). */
  function abrirComandaComCocaCola(tipo: "mesa" | "balcao", mesaId?: number) {
    const comanda = abrirComanda(db, { tipo, mesaId, usuarioAberturaId: usuarioId });
    const produto = db.prepare("SELECT id FROM produtos WHERE nome = 'Coca-Cola Lata 350ml'").get() as {
      id: number;
    };
    adicionarItemProduto(db, {
      comandaId: comanda.id,
      produtoId: produto.id,
      tamanhoId: idDoTamanho(db, "unico"),
      quantidade: 1,
      criadoPorUsuarioId: usuarioId,
    });
    return comanda;
  }

  it("exige caixa aberto antes de fechar a comanda", () => {
    const comanda = abrirComandaComCocaCola("balcao");
    expect(() =>
      fecharComanda(
        db,
        { comandaId: comanda.id, pagamentos: [{ forma: "dinheiro", valorCentavos: 600 }], taxaServicoAceita: false },
        usuarioId,
      ),
    ).toThrow(/abra o caixa/i);
  });

  it("fecha comanda de mesa com pagamento exato em dinheiro, liberando a mesa", () => {
    abrirCaixa(db, 10000, usuarioId);
    const comanda = abrirComandaComCocaCola("mesa", 3);

    const resultado = fecharComanda(
      db,
      { comandaId: comanda.id, pagamentos: [{ forma: "dinheiro", valorCentavos: 600 }], taxaServicoAceita: false },
      usuarioId,
    );

    expect(resultado.comanda.status).toBe("fechada");
    expect(resultado.comanda.fechadaEm).not.toBeNull();
    expect(resultado.totalOriginalCentavos).toBe(600);
    expect(resultado.descontoCentavos).toBe(0);
    expect(resultado.taxaServicoCentavos).toBe(0);
    expect(resultado.totalDevidoCentavos).toBe(600);
    expect(resultado.pixBRCode).toBeNull();
    expect(resultado.pagamentos).toHaveLength(1);
    expect(resultado.pagamentos[0].trocoCentavos).toBeNull();

    const mesa = db.prepare("SELECT status FROM mesas WHERE id = 3").get() as { status: string };
    expect(mesa.status).toBe("livre");
  });

  it("calcula troco para pagamento em dinheiro com valor recebido maior", () => {
    abrirCaixa(db, 10000, usuarioId);
    const comanda = abrirComandaComCocaCola("balcao");

    const resultado = fecharComanda(
      db,
      {
        comandaId: comanda.id,
        pagamentos: [{ forma: "dinheiro", valorCentavos: 600, valorRecebidoCentavos: 1000 }],
        taxaServicoAceita: false,
      },
      usuarioId,
    );

    expect(resultado.pagamentos[0].trocoCentavos).toBe(400);
  });

  it("aceita múltiplas formas de pagamento cuja soma bate com o total", () => {
    abrirCaixa(db, 10000, usuarioId);
    const comanda = abrirComandaComCocaCola("balcao");

    const resultado = fecharComanda(
      db,
      {
        comandaId: comanda.id,
        pagamentos: [
          { forma: "dinheiro", valorCentavos: 400 },
          { forma: "pix", valorCentavos: 200 },
        ],
        taxaServicoAceita: false,
      },
      usuarioId,
    );

    expect(resultado.pagamentos.map((p) => p.forma).sort()).toEqual(["dinheiro", "pix"]);
    expect(listarPagamentosPorComanda(db, comanda.id)).toHaveLength(2);
  });

  it("rejeita quando a soma dos pagamentos não bate com o total devido", () => {
    abrirCaixa(db, 10000, usuarioId);
    const comanda = abrirComandaComCocaCola("balcao");

    expect(() =>
      fecharComanda(
        db,
        { comandaId: comanda.id, pagamentos: [{ forma: "dinheiro", valorCentavos: 500 }], taxaServicoAceita: false },
        usuarioId,
      ),
    ).toThrow(/não bate com o total/i);
  });

  it("ignora taxa em pedido de balcão mesmo se solicitada", () => {
    abrirCaixa(db, 10000, usuarioId);
    const comanda = abrirComandaComCocaCola("balcao");
    const resultado = fecharComanda(db, {
      comandaId: comanda.id, pagamentos: [{ forma: "pix", valorCentavos: 600 }], taxaServicoAceita: true,
    }, usuarioId);
    expect(resultado.taxaServicoCentavos).toBe(0);
  });

  it("aplica taxa de serviço de 10% só quando aceita", () => {
    abrirCaixa(db, 10000, usuarioId);
    const comanda = abrirComandaComCocaCola("mesa", 1);

    const resultado = fecharComanda(
      db,
      { comandaId: comanda.id, pagamentos: [{ forma: "dinheiro", valorCentavos: 660 }], taxaServicoAceita: true },
      usuarioId,
    );

    expect(resultado.taxaServicoCentavos).toBe(60);
    expect(resultado.totalDevidoCentavos).toBe(660);
  });

  it("aplica desconto antes da taxa de serviço e registra o motivo na auditoria", () => {
    abrirCaixa(db, 10000, usuarioId);
    const comanda = abrirComandaComCocaCola("mesa", 1);

    // total 600 - 10% desconto = 540; + 10% taxa sobre 540 = 54 => devido 594
    const resultado = fecharComanda(
      db,
      {
        comandaId: comanda.id,
        pagamentos: [{ forma: "dinheiro", valorCentavos: 594 }],
        taxaServicoAceita: true,
        desconto: { tipo: "percentual", valor: 10, motivo: "Cliente fidelidade" },
      },
      usuarioId,
    );

    expect(resultado.descontoCentavos).toBe(60);
    expect(resultado.taxaServicoCentavos).toBe(54);
    expect(resultado.totalDevidoCentavos).toBe(594);

    const auditoria = db
      .prepare("SELECT * FROM auditoria WHERE acao = 'aplicar_desconto' ORDER BY id DESC LIMIT 1")
      .get() as { usuario_id: number; detalhes: string };
    expect(auditoria.usuario_id).toBe(usuarioId);
    expect(JSON.parse(auditoria.detalhes)).toMatchObject({ motivo: "Cliente fidelidade", descontoCentavos: 60 });
  });

  it("não permite fechar uma comanda que já está fechada", () => {
    abrirCaixa(db, 10000, usuarioId);
    const comanda = abrirComandaComCocaCola("balcao");
    fecharComanda(
      db,
      { comandaId: comanda.id, pagamentos: [{ forma: "dinheiro", valorCentavos: 600 }], taxaServicoAceita: false },
      usuarioId,
    );

    expect(() =>
      fecharComanda(
        db,
        { comandaId: comanda.id, pagamentos: [{ forma: "dinheiro", valorCentavos: 600 }], taxaServicoAceita: false },
        usuarioId,
      ),
    ).toThrow(/já está fechada/i);
  });
});
