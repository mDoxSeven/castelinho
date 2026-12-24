import { vincularClienteDelivery } from "./repositories/comandas";
import { beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./database";
import { abrirComanda, adicionarItemPizza, atualizarStatusItem, buscarComandaComItens } from "./repositories/comandas";
import { adicionarItemProduto } from "./repositories/comandas";
import { definirAtivoBairroTaxa, listarBairrosTaxa, salvarBairroTaxa } from "./repositories/bairros";
import {
  atualizarCliente,
  buscarClientePorId,
  buscarClientePorTelefone,
  buscarClientes,
  criarCliente,
  criarEndereco,
  excluirCliente,
  listarEnderecosDoCliente,
} from "./repositories/clientes";
import { listarFilaDeEntregas } from "./repositories/entregas";
import type { SqliteDatabase } from "./index";

function idDoAdministrador(db: SqliteDatabase): number {
  const row = db.prepare("SELECT id FROM usuarios WHERE nome = 'Admin Castelinho'").get() as { id: number };
  return row.id;
}

function idDoSabor(db: SqliteDatabase, nome: string): number {
  return (db.prepare("SELECT id FROM sabores WHERE nome = ?").get(nome) as { id: number }).id;
}

function idDoTamanho(db: SqliteDatabase, codigo: string): number {
  return (db.prepare("SELECT id FROM tamanhos WHERE codigo = ?").get(codigo) as { id: number }).id;
}

/** Abre uma comanda delivery com um item de pizza já marcado como pronto — pronta pra sair. */
function abrirEntregaPronta(
  db: SqliteDatabase,
  usuarioId: number,
  clienteId: number,
  enderecoId: number,
): number {
  const comanda = abrirComanda(db, { tipo: "delivery", clienteId, enderecoId, usuarioAberturaId: usuarioId });
  const item = adicionarItemPizza(db, {
    comandaId: comanda.id,
    tamanhoId: idDoTamanho(db, "media"),
    saborIds: [idDoSabor(db, "Mussarela")],
    criadoPorUsuarioId: usuarioId,
  });
  atualizarStatusItem(db, item.id, "em_preparo", usuarioId);
  atualizarStatusItem(db, item.id, "pronto", usuarioId);
  return comanda.id;
}

describe("bairros_taxa", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  it("já vem com bairros de exemplo, todos ativos", () => {
    const bairros = listarBairrosTaxa(db);
    expect(bairros.length).toBeGreaterThanOrEqual(5);
    expect(bairros.every((b) => b.ativo)).toBe(true);
  });

  it("cria um bairro novo", () => {
    const bairro = salvarBairroTaxa(db, { nome: "Vila Extra", taxaCentavos: 1500 }, usuarioId);
    expect(bairro.nome).toBe("Vila Extra");
    expect(bairro.taxaCentavos).toBe(1500);
    expect(bairro.ativo).toBe(true);
  });

  it("salvar de novo com o mesmo nome atualiza a taxa (upsert), não duplica", () => {
    salvarBairroTaxa(db, { nome: "Centro", taxaCentavos: 999 }, usuarioId);
    const bairros = listarBairrosTaxa(db).filter((b) => b.nome === "Centro");
    expect(bairros).toHaveLength(1);
    expect(bairros[0].taxaCentavos).toBe(999);
  });

  it("rejeita nome vazio e taxa negativa", () => {
    expect(() => salvarBairroTaxa(db, { nome: "  ", taxaCentavos: 500 }, usuarioId)).toThrow();
    expect(() => salvarBairroTaxa(db, { nome: "Bairro X", taxaCentavos: -1 }, usuarioId)).toThrow();
  });

  it("desativar tira o bairro da lista de ativos, mas ele continua existindo", () => {
    const bairro = salvarBairroTaxa(db, { nome: "Bairro Temporário", taxaCentavos: 600 }, usuarioId);
    definirAtivoBairroTaxa(db, bairro.id, false, usuarioId);
    const encontrado = listarBairrosTaxa(db).find((b) => b.id === bairro.id);
    expect(encontrado?.ativo).toBe(false);
  });
});

describe("clientes e endereços", () => {
  let db: SqliteDatabase;

  beforeEach(() => {
    db = openDatabase(":memory:");
  });

  it("encontra cliente seedado buscando por telefone com ou sem formatação", () => {
    const comFormatacao = buscarClientePorTelefone(db, "(11) 98811-2233");
    const soDigitos = buscarClientePorTelefone(db, "11988112233");
    expect(comFormatacao).not.toBeNull();
    expect(comFormatacao?.id).toBe(soDigitos?.id);
    expect(comFormatacao?.nome).toBe("Ana Paula Ferreira");
  });

  it("retorna null pra telefone que não existe", () => {
    expect(buscarClientePorTelefone(db, "11900000000")).toBeNull();
  });

  it("cria cliente novo e exige nome e telefone", () => {
    const cliente = criarCliente(db, { nome: "Zé da Pizza", telefone: "(11) 91234-5678" });
    expect(buscarClientePorId(db, cliente.id)).toEqual(cliente);
    expect(() => criarCliente(db, { nome: "", telefone: "11900000000" })).toThrow();
    expect(() => criarCliente(db, { nome: "Sem Telefone", telefone: "" })).toThrow();
  });

  it("cria endereço vinculado ao bairro e reflete o nome do bairro na leitura", () => {
    const cliente = criarCliente(db, { nome: "Zé da Pizza", telefone: "(11) 91234-5678" });
    const [centro] = listarBairrosTaxa(db).filter((b) => b.nome === "Centro");

    const endereco = criarEndereco(db, {
      clienteId: cliente.id,
      bairroTaxaId: centro.id,
      endereco: "Rua das Palmeiras, 123",
      complemento: "Apto 45",
      referencia: "Perto da padaria",
    });

    expect(endereco.bairroNome).toBe("Centro");
    expect(listarEnderecosDoCliente(db, cliente.id)).toEqual([endereco]);
  });

  it("busca clientes por nome parcial, sem diferenciar maiúsculas", () => {
    const encontrados = buscarClientes(db, "ana paula");
    expect(encontrados.map((c) => c.nome)).toContain("Ana Paula Ferreira");
  });

  it("busca clientes por telefone parcial (com ou sem formatação)", () => {
    const encontrados = buscarClientes(db, "988112233");
    expect(encontrados.map((c) => c.nome)).toContain("Ana Paula Ferreira");
  });

  it("sem termo, lista todos os clientes ordenados por nome", () => {
    const todos = buscarClientes(db);
    expect(todos.length).toBeGreaterThanOrEqual(20);
    const nomes = todos.map((c) => c.nome);
    expect(nomes).toEqual([...nomes].sort((a, b) => a.localeCompare(b)));
  });

  it("termo sem letra nem dígito compatível não retorna nada", () => {
    expect(buscarClientes(db, "xxxxxxxxxxzzzzzzzz")).toEqual([]);
  });

  it("atualiza nome, telefone, email e observações de um cliente existente", () => {
    const cliente = criarCliente(db, { nome: "Zé da Pizza", telefone: "(11) 91234-5678" });
    const atualizado = atualizarCliente(db, cliente.id, {
      nome: "José da Pizza",
      telefone: "(11) 99999-8888",
      email: "jose@example.com",
      observacoes: "Prefere sem cebola",
    });

    expect(atualizado).toEqual({
      id: cliente.id,
      nome: "José da Pizza",
      telefone: "(11) 99999-8888",
      email: "jose@example.com",
      observacoes: "Prefere sem cebola",
    });
    expect(buscarClientePorTelefone(db, "11999998888")?.id).toBe(cliente.id);
  });

  it("atualizar exige nome e telefone, e rejeita cliente inexistente", () => {
    const cliente = criarCliente(db, { nome: "Zé da Pizza", telefone: "(11) 91234-5678" });
    expect(() => atualizarCliente(db, cliente.id, { nome: "", telefone: "11900000000" })).toThrow();
    expect(() => atualizarCliente(db, cliente.id, { nome: "Novo Nome", telefone: "" })).toThrow();
    expect(() => atualizarCliente(db, 999999, { nome: "Ninguém", telefone: "11900000000" })).toThrow(
      /não encontrado/i,
    );
  });

  it("excluir cliente some da busca (exclusão lógica), e rejeita id inexistente", () => {
    const usuarioId = idDoAdministrador(db);
    const cliente = criarCliente(db, { nome: "Zé da Pizza", telefone: "(11) 91234-5678" });

    excluirCliente(db, cliente.id, usuarioId);

    expect(buscarClientePorId(db, cliente.id)).toBeNull();
    expect(buscarClientes(db, "Zé da Pizza")).toEqual([]);
    expect(() => excluirCliente(db, cliente.id, usuarioId)).toThrow(/não encontrado/i);
    expect(() => excluirCliente(db, 999999, usuarioId)).toThrow(/não encontrado/i);
  });
});

describe("abrirComanda com delivery", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  it("congela a taxa do bairro na comanda e soma no total", () => {
    const cliente = criarCliente(db, { nome: "Zé da Pizza", telefone: "(11) 91234-5678" });
    const [centro] = listarBairrosTaxa(db).filter((b) => b.nome === "Centro");
    const endereco = criarEndereco(db, { clienteId: cliente.id, bairroTaxaId: centro.id, endereco: "Rua A, 1" });

    const comanda = abrirComanda(db, {
      tipo: "delivery",
      clienteId: cliente.id,
      enderecoId: endereco.id,
      usuarioAberturaId: usuarioId,
    });

    expect(comanda.taxaEntregaCentavos).toBe(centro.taxaCentavos);

    const produto = db.prepare("SELECT id FROM produtos WHERE nome = 'Coca-Cola Lata 350ml'").get() as {
      id: number;
    };
    const tamanho = db.prepare("SELECT id FROM tamanhos WHERE codigo = 'unico'").get() as { id: number };
    adicionarItemProduto(db, {
      comandaId: comanda.id,
      produtoId: produto.id,
      tamanhoId: tamanho.id,
      criadoPorUsuarioId: usuarioId,
    });

    const comItens = buscarComandaComItens(db, comanda.id);
    // Coca-Cola = 600 centavos + taxa do Centro (500 centavos, seed) = 1100
    expect(comItens.totalCentavos).toBe(600 + centro.taxaCentavos);
  });

  it("mudar a taxa do bairro depois não afeta pedido já aberto", () => {
    const cliente = criarCliente(db, { nome: "Zé da Pizza", telefone: "(11) 91234-5678" });
    const [centro] = listarBairrosTaxa(db).filter((b) => b.nome === "Centro");
    const endereco = criarEndereco(db, { clienteId: cliente.id, bairroTaxaId: centro.id, endereco: "Rua A, 1" });

    const comanda = abrirComanda(db, {
      tipo: "delivery",
      clienteId: cliente.id,
      enderecoId: endereco.id,
      usuarioAberturaId: usuarioId,
    });

    salvarBairroTaxa(db, { nome: "Centro", taxaCentavos: centro.taxaCentavos * 3 }, usuarioId);

    const comItens = buscarComandaComItens(db, comanda.id);
    expect(comItens.taxaEntregaCentavos).toBe(centro.taxaCentavos);
  });

  it("rejeita endereço que não pertence ao cliente informado", () => {
    const clienteA = criarCliente(db, { nome: "Cliente A", telefone: "(11) 91111-1111" });
    const clienteB = criarCliente(db, { nome: "Cliente B", telefone: "(11) 92222-2222" });
    const enderecoDoA = criarEndereco(db, { clienteId: clienteA.id, endereco: "Rua A, 1" });

    expect(() =>
      abrirComanda(db, {
        tipo: "delivery",
        clienteId: clienteB.id,
        enderecoId: enderecoDoA.id,
        usuarioAberturaId: usuarioId,
      }),
    ).toThrow(/não pertence ao cliente/i);
  });

  it("endereço sem bairro vinculado gera taxa zero, não erro", () => {
    const cliente = criarCliente(db, { nome: "Zé da Pizza", telefone: "(11) 91234-5678" });
    const endereco = criarEndereco(db, { clienteId: cliente.id, endereco: "Rua sem bairro cadastrado, 1" });

    const comanda = abrirComanda(db, {
      tipo: "delivery",
      clienteId: cliente.id,
      enderecoId: endereco.id,
      usuarioAberturaId: usuarioId,
    });

    expect(comanda.taxaEntregaCentavos).toBe(0);
  });
});

describe("listarFilaDeEntregas (seção 6, item 9)", () => {
  let db: SqliteDatabase;
  let usuarioId: number;

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = idDoAdministrador(db);
  });

  function voltarNoTempo(itemId: number, minutosAtras: number): void {
    const iso = new Date(Date.now() - minutosAtras * 60_000).toISOString().replace("Z", "000Z");
    db.prepare("UPDATE comanda_itens SET updated_at = ? WHERE comanda_id = ?").run(iso, itemId);
  }

  it("não lista comanda delivery ainda não pronta, nem comanda de mesa/balcão", () => {
    const cliente = criarCliente(db, { nome: "Zé da Pizza", telefone: "(11) 91234-5678" });
    const endereco = criarEndereco(db, { clienteId: cliente.id, endereco: "Rua A, 1" });
    const comanda = abrirComanda(db, {
      tipo: "delivery",
      clienteId: cliente.id,
      enderecoId: endereco.id,
      usuarioAberturaId: usuarioId,
    });
    adicionarItemPizza(db, {
      comandaId: comanda.id,
      tamanhoId: idDoTamanho(db, "media"),
      saborIds: [idDoSabor(db, "Mussarela")],
      criadoPorUsuarioId: usuarioId,
    });

    expect(listarFilaDeEntregas(db)).toEqual([]);
  });

  it("lista entrega pronta com bairro, endereço e nome do cliente", () => {
    const cliente = criarCliente(db, { nome: "Zé da Pizza", telefone: "(11) 91234-5678" });
    const [centro] = listarBairrosTaxa(db).filter((b) => b.nome === "Centro");
    const endereco = criarEndereco(db, {
      clienteId: cliente.id,
      bairroTaxaId: centro.id,
      endereco: "Rua das Palmeiras, 123",
    });
    const comandaId = abrirEntregaPronta(db, usuarioId, cliente.id, endereco.id);

    const fila = listarFilaDeEntregas(db);
    expect(fila).toEqual([
      {
        comandaId,
        bairro: "Centro",
        endereco: "Rua das Palmeiras, 123",
        clienteNome: "Zé da Pizza",
        posicao: 1,
        motivo: "Sozinha nessa leva",
      },
    ]);
  });

  it("agrupa entregas do mesmo bairro e ordena bairros por quem ficou pronto primeiro", () => {
    const cliente = criarCliente(db, { nome: "Cliente Um", telefone: "(11) 91111-1111" });
    const [centro] = listarBairrosTaxa(db).filter((b) => b.nome === "Centro");
    const [outroBairro] = listarBairrosTaxa(db).filter((b) => b.nome !== "Centro");

    const enderecoCentro1 = criarEndereco(db, { clienteId: cliente.id, bairroTaxaId: centro.id, endereco: "Rua 1" });
    const enderecoCentro2 = criarEndereco(db, { clienteId: cliente.id, bairroTaxaId: centro.id, endereco: "Rua 2" });
    const enderecoOutro = criarEndereco(db, { clienteId: cliente.id, bairroTaxaId: outroBairro.id, endereco: "Rua 3" });

    // Outro bairro fica pronto primeiro (mais no passado) — deve sair na frente do grupo Centro.
    const comandaOutro = abrirEntregaPronta(db, usuarioId, cliente.id, enderecoOutro.id);
    voltarNoTempo(comandaOutro, 20);

    const comandaCentro1 = abrirEntregaPronta(db, usuarioId, cliente.id, enderecoCentro1.id);
    voltarNoTempo(comandaCentro1, 10);
    const comandaCentro2 = abrirEntregaPronta(db, usuarioId, cliente.id, enderecoCentro2.id);
    voltarNoTempo(comandaCentro2, 5);

    const fila = listarFilaDeEntregas(db);
    expect(fila.map((f) => f.comandaId)).toEqual([comandaOutro, comandaCentro1, comandaCentro2]);
    expect(fila[1].motivo).toContain("Agrupada com mais 1 entrega de Centro");
  });

  it("entrega sem bairro cadastrado ainda aparece na fila, sem quebrar", () => {
    const cliente = criarCliente(db, { nome: "Zé da Pizza", telefone: "(11) 91234-5678" });
    const endereco = criarEndereco(db, { clienteId: cliente.id, endereco: "Rua sem bairro" });
    const comandaId = abrirEntregaPronta(db, usuarioId, cliente.id, endereco.id);

    const fila = listarFilaDeEntregas(db);
    expect(fila).toEqual([
      { comandaId, bairro: null, endereco: "Rua sem bairro", clienteNome: "Zé da Pizza", posicao: 1, motivo: "Sozinha nessa leva" },
    ]);
  });
});

it("abre delivery sem cliente e vincula depois preservando itens e recalculando somente a entrega", () => {
  const db = openDatabase(":memory:");
  try {
    const usuarioId = idDoAdministrador(db);
    const pedido = abrirComanda(db, {tipo: "delivery", usuarioAberturaId: usuarioId});
    expect(pedido.clienteId).toBeNull();
    const item = adicionarItemPizza(db, {comandaId:pedido.id, tamanhoId:idDoTamanho(db,"media"), saborIds:[idDoSabor(db,"Mussarela")], criadoPorUsuarioId:usuarioId});
    const antes = buscarComandaComItens(db,pedido.id);
    const cliente = criarCliente(db, {nome:"Cliente posterior",telefone:"11987654321"});
    const bairro = salvarBairroTaxa(db,{nome:"Bairro posterior",taxaCentavos:1200},usuarioId);
    const endereco = criarEndereco(db,{clienteId:cliente.id,endereco:"Rua Teste, 123",bairroTaxaId:bairro.id});
    const vinculado = vincularClienteDelivery(db,pedido.id,cliente.id,endereco.id,usuarioId);
    expect(vinculado.id).toBe(pedido.id);
    expect(vinculado.itens.some(i=>i.id===item.id)).toBe(true);
    expect(vinculado.totalCentavos).toBe(antes.totalCentavos+1200);
    expect(vinculado.clienteId).toBe(cliente.id);
    const outro = criarCliente(db,{nome:"Outro",telefone:"11912345678"});
    expect(()=>vincularClienteDelivery(db,pedido.id,outro.id,endereco.id,usuarioId)).toThrow();
    expect(buscarComandaComItens(db,pedido.id).clienteId).toBe(cliente.id);
    db.prepare("UPDATE comandas SET status='fechada' WHERE id=?").run(pedido.id);
    expect(()=>vincularClienteDelivery(db,pedido.id,cliente.id,endereco.id,usuarioId)).toThrow();
  } finally {db.close();}
});
