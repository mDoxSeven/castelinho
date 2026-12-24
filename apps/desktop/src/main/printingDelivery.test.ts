import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  abrirCaixa, abrirComanda, adicionarItemPizza, buscarComandaComItens, criarCliente, criarEndereco,
  fecharComanda, openDatabase, salvarBairroTaxa, salvarConfiguracaoPix, salvarImpressora,
  type SqliteDatabase,
} from "@castelinho/db";
import { montarPixBRCode } from "@castelinho/printing";
import { formatCentavos } from "@castelinho/shared";
import { confirmarDadosEntrega, imprimirConta, imprimirCozinha, imprimirItensCozinha, imprimirEntregador, imprimirRecibo, receberPagamento } from "./printing";
import { cupomParaHtml } from "./cupomWindows";

vi.mock("@castelinho/printing", async (original) => ({
  ...await original<typeof import("@castelinho/printing")>(),
  enviarParaImpressoraRede: vi.fn().mockResolvedValue({ ok: true }),
}));

describe("Impressão do delivery com cadastro e pagamento reais", () => {
  let db: SqliteDatabase;
  let usuarioId: number;
  let comandaId: number;
  const pix = { chave: "teste@example.com", nomeRecebedor: "Castelinho Teste", cidade: "SAO PAULO" };

  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = (db.prepare("SELECT id FROM usuarios LIMIT 1").get() as {id: number}).id;
    const cliente = criarCliente(db, { nome: "Cliente da entrega", telefone: "11900001234" });
    const bairro = salvarBairroTaxa(db, { nome: "Bairro do pedido", taxaCentavos: 800 }, usuarioId);
    const endereco = criarEndereco(db, { clienteId: cliente.id, bairroTaxaId: bairro.id,
      endereco: "Rua do Pedido, 123", complemento: "Casa 2", referencia: "Portao verde" });
    // O mais recente não é necessariamente o endereço escolhido para este pedido.
    criarEndereco(db, { clienteId: cliente.id, endereco: "Outro endereco, 999" });
    const comanda = abrirComanda(db, { tipo: "delivery", clienteId: cliente.id, enderecoId: endereco.id, usuarioAberturaId: usuarioId });
    comandaId = comanda.id;
    const tamanho = db.prepare("SELECT id FROM tamanhos WHERE codigo='media'").get() as {id: number};
    const sabor = db.prepare("SELECT id FROM sabores WHERE nome='Mussarela'").get() as {id: number};
    adicionarItemPizza(db, { comandaId, tamanhoId: tamanho.id, saborIds: [sabor.id], criadoPorUsuarioId: usuarioId, observacoes: ["Primeira rodada"] });
    for (const destino of ["caixa", "entrega"] as const) {
      salvarImpressora(db, { destino, nome: destino, tipoConexao: "rede", host: "127.0.0.1", porta: 9100 });
    }
    salvarConfiguracaoPix(db, pix, usuarioId);
  });
  afterEach(() => db.close());

  function ultimaVia(): Buffer {
    return (db.prepare("SELECT conteudo FROM fila_impressao ORDER BY id DESC LIMIT 1").get() as {conteudo: Buffer}).conteudo;
  }
  function conferirEndereco(texto: string): void {
    for (const campo of ["Cliente da entrega", "11900001234", "Rua do Pedido, 123", "Bairro do pedido", "Casa 2", "Portao verde"]) {
      expect(texto).toContain(campo);
    }
    expect(texto).not.toContain("Outro endereco");
  }

  it("salva taxa manual e imprime em todas as vias sem somar duas vezes", async () => {
    const antes = buscarComandaComItens(db, comandaId);
    const base = antes.totalCentavos - (antes.taxaEntregaCentavos ?? 0);
    const dados = {enderecoOuObservacao:"Rua Teste",formaPagamento:"pix" as const,valorAReceberCentavos:1,taxaEntregaCentavos:1500};
    await imprimirCozinha(db,comandaId,dados);
    expect(buscarComandaComItens(db,comandaId).totalCentavos).toBe(base+1500);
    expect(ultimaVia().toString("latin1")).toContain("Taxa de entrega");
    expect(ultimaVia().toString("latin1")).toContain("R$ 15,00");
    const qr = montarPixBRCode({...pix,valorCentavos:base+1500});
    expect(ultimaVia().includes(Buffer.from(qr))).toBe(true);
    await imprimirCozinha(db,comandaId,dados);
    expect(buscarComandaComItens(db,comandaId).totalCentavos).toBe(base+1500);
    await imprimirConta(db,comandaId);
    expect(ultimaVia().toString("latin1")).toContain("R$ 15,00");
    await imprimirEntregador(db,comandaId,dados);
    expect(ultimaVia().toString("latin1")).toContain("Taxa de entrega");
    expect(ultimaVia().toString("latin1")).toContain("R$ 15,00");
    expect(ultimaVia().includes(Buffer.from(qr))).toBe(true);
  });

  it("mantém bairro e taxa digitados sem cadastro nas vias e no pagamento final", async () => {
    db.prepare("UPDATE comandas SET cliente_id=NULL,endereco_id=NULL,taxa_entrega_centavos=0 WHERE id=?").run(comandaId);
    const base = buscarComandaComItens(db, comandaId).totalCentavos;
    const dados = {enderecoOuObservacao:"Rua Manual, 42", bairro:"Bairro Manual", telefoneCliente:"79912345678", formaPagamento:"dinheiro" as const, valorAReceberCentavos:base+1200,taxaEntregaCentavos:1200};
    confirmarDadosEntrega(db, comandaId, dados);
    expect(buscarComandaComItens(db, comandaId).totalCentavos).toBe(base+1200);
    for (const imprimir of [imprimirCozinha, imprimirConta]) {
      await imprimir(db, comandaId);
      const texto = ultimaVia().toString("latin1");
      expect(texto).toContain("Bairro: Bairro Manual");
      expect(texto).toContain("Rua Manual, 42");
      expect(texto).toContain("R$ 12,00");
      expect(texto).toContain(formatCentavos(base+1200));
    }
    await imprimirEntregador(db, comandaId, dados);
    expect(ultimaVia().toString("latin1")).toContain("Bairro: Bairro Manual");
    abrirCaixa(db, 0, usuarioId);
    const resultado = await receberPagamento(db,{comandaId,taxaServicoAceita:false,pagamentos:[{forma:"dinheiro",valorCentavos:base+1200}],imprimirComprovante:true},usuarioId);
    expect(resultado.totalDevidoCentavos).toBe(base+1200);
    expect(ultimaVia().toString("latin1")).toContain("Bairro: Bairro Manual");
    expect(ultimaVia().toString("latin1")).toMatch(new RegExp("Subtotal +"+formatCentavos(base).replace("$","\\$")));
  });

  it("salva telefone opcional da retirada e imprime na cozinha, conta e recibo", async () => {
    db.prepare("UPDATE comandas SET tipo='retirada',cliente_id=NULL,endereco_id=NULL,taxa_entrega_centavos=NULL WHERE id=?").run(comandaId);
    const total = buscarComandaComItens(db, comandaId).totalCentavos;
    confirmarDadosEntrega(db,comandaId,{enderecoOuObservacao:"",telefoneCliente:"79987654321",valorAReceberCentavos:total});
    for (const imprimir of [imprimirCozinha, imprimirConta]) {
      await imprimir(db, comandaId);
      expect(ultimaVia().toString("latin1")).toContain("Telefone: 79987654321");
      expect(ultimaVia().toString("latin1")).not.toContain("Taxa de entrega");
    }
    abrirCaixa(db,0,usuarioId);
    await receberPagamento(db,{comandaId,taxaServicoAceita:false,pagamentos:[{forma:"pix",valorCentavos:total}],imprimirComprovante:true},usuarioId);
    expect(ultimaVia().toString("latin1")).toContain("Telefone: 79987654321");
  });

  it("valida troco sobre o total com taxa sem alterar pedido na falha", () => {
    const antes = buscarComandaComItens(db,comandaId);
    expect(()=>imprimirCozinha(db,comandaId,{enderecoOuObservacao:"Rua",formaPagamento:"dinheiro",valorAReceberCentavos:0,taxaEntregaCentavos:5000,trocoParaCentavos:antes.totalCentavos})).toThrow("cobrir");
    expect(buscarComandaComItens(db,comandaId).totalCentavos).toBe(antes.totalCentavos);
  });

  it("confirma dinheiro e imprime valor recebido, troco e endereco na cozinha", async () => {
    const total = buscarComandaComItens(db, comandaId).totalCentavos;
    await imprimirCozinha(db, comandaId, {enderecoOuObservacao: "Rua confirmada, 42", formaPagamento: "dinheiro", valorAReceberCentavos: 1, trocoParaCentavos: total + 2000});
    const texto = ultimaVia().toString("latin1");
    expect(texto).toContain("Rua confirmada, 42");
    expect(texto).toContain("Cliente paga com");
    expect(texto).toContain("LEVAR TROCO");
    expect(texto).toContain("R$ 20,00");
    expect(texto).toContain(formatCentavos(total));
    expect(buscarComandaComItens(db, comandaId).pagamentoPrevisto).toBe("dinheiro");
    expect(db.prepare("SELECT COUNT(*) AS n FROM pagamentos").get()).toEqual({n: 0});
    await imprimirCozinha(db, comandaId);
    expect(ultimaVia().toString("latin1")).toContain("Rua confirmada, 42");
    expect(ultimaVia().toString("latin1")).toContain("LEVAR TROCO");
  });

  it.each(["pix", "credito", "debito", "online"] as const)("confirma %s com cobranca correta na cozinha", async (formaPagamento) => {
    const total = buscarComandaComItens(db, comandaId).totalCentavos;
    await imprimirCozinha(db, comandaId, {enderecoOuObservacao: "Rua Teste", formaPagamento, valorAReceberCentavos: 1, trocoParaCentavos: total + 500});
    const texto = ultimaVia().toString("latin1");
    const valor = formaPagamento === "online" ? 0 : total + (formaPagamento === "credito" ? Math.round(total * 0.05) : 0);
    expect(texto).toContain(formatCentavos(valor));
    expect(texto).not.toContain("LEVAR TROCO");
    if (formaPagamento === "pix") expect(texto).toContain("br.gov.bcb.pix");
    else expect(texto).not.toContain("br.gov.bcb.pix");
  });

  it("recusa troco insuficiente e Pix sem chave antes de enfileirar", async () => {
    expect(() => imprimirCozinha(db, comandaId, {enderecoOuObservacao: "Rua", formaPagamento: "dinheiro", valorAReceberCentavos: 0, trocoParaCentavos: 1})).toThrow("cobrir");
    salvarConfiguracaoPix(db, {...pix, chave: ""}, usuarioId);
    expect(() => imprimirCozinha(db, comandaId, {enderecoOuObservacao: "Rua", formaPagamento: "pix", valorAReceberCentavos: 0})).toThrow("chave Pix");
    expect(db.prepare("SELECT COUNT(*) AS n FROM fila_impressao").get()).toEqual({n: 0});
  });

  it("registra pagamento sem imprimir por padrão", async () => {
    abrirCaixa(db, 0, usuarioId);
    const total = buscarComandaComItens(db, comandaId).totalCentavos;
    const resultado = await receberPagamento(db, { comandaId, taxaServicoAceita: false, pagamentos: [{ forma: "dinheiro", valorCentavos: total }] }, usuarioId);
    expect(resultado.comanda.status).toBe("fechada");
    expect(resultado.impressao).toBeUndefined();
    expect(db.prepare("SELECT COUNT(*) AS n FROM pagamentos").get()).toEqual({ n: 1 });
    expect(db.prepare("SELECT COUNT(*) AS n FROM fila_impressao").get()).toEqual({ n: 0 });
  });

  it.each(["dinheiro", "debito", "credito"] as const)("imprime comprovante opcional de %s sem Pix mesmo com chave cadastrada", async (forma) => {
    abrirCaixa(db, 0, usuarioId);
    const total = buscarComandaComItens(db, comandaId).totalCentavos;
    const resultado = await receberPagamento(db, { comandaId, imprimirComprovante: true, taxaServicoAceita: false, pagamentos: [{ forma, valorCentavos: total }] }, usuarioId);
    expect(resultado.impressao?.impresso).toBe(true);
    const texto = ultimaVia().toString("latin1");
    expect(texto).not.toContain("Pague com Pix");
    expect(texto).not.toContain("BR.GOV.BCB.PIX");
    conferirEndereco(texto);
  });

  it("no pagamento dividido gera QR somente com a parcela Pix", async () => {
    abrirCaixa(db, 0, usuarioId);
    const total = buscarComandaComItens(db, comandaId).totalCentavos;
    await receberPagamento(db, { comandaId, imprimirComprovante: true, taxaServicoAceita: false, pagamentos: [{ forma: "dinheiro", valorCentavos: total - 1500 }, { forma: "pix", valorCentavos: 1500 }] }, usuarioId);
    expect(ultimaVia().toString("latin1")).toContain(montarPixBRCode({ ...pix, valorCentavos: 1500 }));
    expect(ultimaVia().toString("latin1")).not.toContain(montarPixBRCode({ ...pix, valorCentavos: total }));
  });

  it("mantém o pagamento quando o comprovante não pode ser impresso", async () => {
    db.prepare("DELETE FROM impressoras").run();
    abrirCaixa(db, 0, usuarioId);
    const total = buscarComandaComItens(db, comandaId).totalCentavos;
    const resultado = await receberPagamento(db, { comandaId, imprimirComprovante: true, taxaServicoAceita: false, pagamentos: [{ forma: "pix", valorCentavos: total }] }, usuarioId);
    expect(resultado.impressao?.impresso).toBe(false);
    expect(buscarComandaComItens(db, comandaId).status).toBe("fechada");
    expect(db.prepare("SELECT COUNT(*) AS n FROM pagamentos").get()).toEqual({ n: 1 });
  });

  it.each(["dinheiro", "credito", undefined] as const)("não inclui Pix na entrega com pagamento %s", async (formaPagamento) => {
    await imprimirEntregador(db, comandaId, { enderecoOuObservacao: "Rua Teste", valorAReceberCentavos: 6300, formaPagamento });
    expect(ultimaVia().toString("latin1")).not.toContain("Pague com Pix");
    expect(ultimaVia().toString("latin1")).not.toContain("BR.GOV.BCB.PIX");
  });

  it("inclui o endereço do delivery na via da cozinha, com itens completos e valores", async () => {
    await imprimirCozinha(db, comandaId);
    const texto = ultimaVia().toString("latin1");
    for (const campo of ["Rua do Pedido, 123", "Bairro do pedido", "Casa 2", "Portao verde", "Mussarela", "Primeira rodada"]) expect(texto).toContain(campo);
    expect(texto).not.toContain("Outro endereco");
    expect(texto).toContain("R$");
    for (const papel of [58, 80] as const) expect(await cupomParaHtml(ultimaVia(), papel)).toContain("Rua do Pedido, 123");
  });

  it("repete o endereço do delivery ao imprimir somente os itens de uma nova rodada", async () => {
    const antigo = buscarComandaComItens(db, comandaId).itens[0]!;
    const novo = adicionarItemPizza(db, { comandaId, tamanhoId: antigo.tamanhoId!, saborIds: antigo.sabores.map((s) => s.saborId), criadoPorUsuarioId: usuarioId, observacoes: ["Rodada nova"] });
    await imprimirItensCozinha(db, comandaId, [novo.id]);
    const texto = ultimaVia().toString("latin1");
    expect(texto).toContain("Rua do Pedido, 123");
    expect(texto).toContain("Rodada nova");
    expect(texto).not.toContain("Primeira rodada");
    expect(texto).toContain("R$");
  });

  it("avisa quando o delivery não tem endereço selecionado, sem escolher outro cadastro", async () => {
    db.prepare("UPDATE comandas SET endereco_id=NULL WHERE id=?").run(comandaId);
    await imprimirCozinha(db, comandaId);
    const texto = ultimaVia().toString("latin1");
    expect(texto).toContain("(não informado)");
    expect(texto).not.toContain("Outro endereco");
  });

  it("preenche automaticamente o endereço selecionado ao imprimir a conta", async () => {
    expect((await imprimirConta(db, comandaId)).impresso).toBe(true);
    conferirEndereco(ultimaVia().toString("latin1"));
    expect(buscarComandaComItens(db, comandaId).status).toBe("aberta");
    expect(db.prepare("SELECT COUNT(*) AS n FROM pagamentos").get()).toEqual({ n: 0 });
  });

  it("mantém logo, total com desconto, pagamento e QR Pix junto ao endereço no fechamento", async () => {
    abrirCaixa(db, 0, usuarioId);
    const total = buscarComandaComItens(db, comandaId).totalCentavos;
    const fechamento = fecharComanda(db, { comandaId, taxaServicoAceita: false,
      desconto: { tipo: "valor", valor: 500, motivo: "Desconto do pedido" },
      pagamentos: [{ forma: "pix", valorCentavos: total - 500 }] }, usuarioId);
    await imprimirRecibo(db, comandaId, fechamento);
    const via = ultimaVia();
    conferirEndereco(via.toString("latin1"));
    expect(via.subarray(5, 9)).toEqual(Buffer.from([0x1d, 0x76, 0x30, 0]));
    expect(via.toString("latin1")).toContain(formatCentavos(total - 500));
    expect(via.toString("latin1")).toContain("Recebedor: Castelinho Teste");
    expect(via.toString("latin1")).toContain(montarPixBRCode({ ...pix, valorCentavos: total - 500 }));
    expect(db.prepare("SELECT COUNT(*) AS n FROM pagamentos").get()).toEqual({ n: 1 });
    for (const papel of [58, 80] as const) {
      const html = await cupomParaHtml(via, papel);
      expect(html).toContain("Rua do Pedido, 123");
      expect(html).toContain(formatCentavos(total - 500));
      expect(html).toContain('alt="QR Code"');
    }
  });

  it("não escolhe outro endereço quando o pedido não tem endereço vinculado", async () => {
    db.prepare("UPDATE comandas SET endereco_id=NULL WHERE id=?").run(comandaId);
    await imprimirConta(db, comandaId);
    expect(ultimaVia().toString("latin1")).toContain("(não informado)");
    expect(ultimaVia().toString("latin1")).not.toContain("Outro endereco");
  });

  it("imprime valor inteiro numa linha própria e QR Pix na nota do entregador sem registrar pagamento", async () => {
    const total = buscarComandaComItens(db, comandaId).totalCentavos;
    await imprimirEntregador(db, comandaId, { enderecoOuObservacao: "Endereco conferido, 456", valorAReceberCentavos: total, formaPagamento: "pix" });
    const texto = ultimaVia().toString("latin1");
    expect(texto).toContain(`A RECEBER\n${formatCentavos(total)}\n`);
    expect(texto).toContain("Endereco conferido, 456");
    expect(texto).toContain("Cliente da entrega");
    expect(texto).toContain(montarPixBRCode({ ...pix, valorCentavos: total }));
    expect(db.prepare("SELECT COUNT(*) AS n FROM pagamentos").get()).toEqual({ n: 0 });
    expect(buscarComandaComItens(db, comandaId).status).toBe("aberta");
  });

  it("imprime normalmente sem QR quando não há chave Pix", async () => {
    salvarConfiguracaoPix(db, { ...pix, chave: "" }, usuarioId);
    await imprimirEntregador(db, comandaId, { enderecoOuObservacao: "Rua Teste", valorAReceberCentavos: 6800 });
    const texto = ultimaVia().toString("latin1");
    expect(texto).toContain("R$ 68,00");
    expect(texto).not.toContain("Pague com Pix");
  });

  it("não gera nova cobrança Pix para uma comanda já paga e fechada", async () => {
    abrirCaixa(db, 0, usuarioId);
    const total = buscarComandaComItens(db, comandaId).totalCentavos;
    fecharComanda(db, { comandaId, taxaServicoAceita: false, pagamentos: [{ forma: "dinheiro", valorCentavos: total }] }, usuarioId);
    await imprimirEntregador(db, comandaId, { enderecoOuObservacao: "Rua Teste", valorAReceberCentavos: total, trocoParaCentavos: total + 1000 });
    const texto = ultimaVia().toString("latin1");
    expect(texto).toContain("A RECEBER\nR$ 0,00\n");
    expect(texto).not.toContain("Pague com Pix");
    expect(texto).not.toContain("Troco para");
  });
});
