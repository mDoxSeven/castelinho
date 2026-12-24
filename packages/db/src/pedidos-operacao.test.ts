import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./database";
import { aplicarCardapioCastelinho } from "./cardapioCastelinho";
import { abrirComanda, adicionarItemPizza, adicionarItemProduto, buscarComandaComItens, buscarComandaPorId, cancelarComanda, cancelarItem, definirBebidaPromocional, fecharComanda, listarComandasAbertas, atualizarStatusItem } from "./repositories/comandas";
import { abrirCaixa } from "./repositories/caixa";
import { criarInsumo, salvarFichaTecnica } from "./repositories/estoque";
import { buscarClientes, criarCliente } from "./repositories/clientes";
import { salvarImpressora } from "./repositories/impressoras";
import { buscarJobParaEnviar, enfileirarImpressao, listarJobsParaRetry, marcarFalhou } from "./repositories/filaImpressao";
import type { SqliteDatabase } from "./index";

describe("operações de pedidos solicitadas pela pizzaria", () => {
  let db: SqliteDatabase, usuarioId: number, tamanhoId: number, saborId: number;
  beforeEach(() => {
    db = openDatabase(":memory:"); aplicarCardapioCastelinho(db);
    usuarioId = (db.prepare("SELECT id FROM usuarios LIMIT 1").get() as {id:number}).id;
    tamanhoId = (db.prepare("SELECT id FROM tamanhos WHERE codigo='pequena'").get() as {id:number}).id;
    saborId = (db.prepare("SELECT id FROM sabores WHERE nome='Calabresa'").get() as {id:number}).id;
  });
  afterEach(() => db.close());
  const ativos = (id:number) => buscarComandaComItens(db,id).itens.filter((item) => !item.canceladoEm);
  function pizza(comandaId:number) { return adicionarItemPizza(db,{comandaId,tamanhoId,saborIds:[saborId],criadoPorUsuarioId:usuarioId}); }
  function refrigerante(nome:string) { return db.prepare("SELECT p.id,pp.tamanho_id FROM produtos p JOIN produto_preco pp ON pp.produto_id=p.id WHERE p.nome=? AND p.deleted_at IS NULL").get(nome) as {id:number;tamanho_id:number}; }
  function estoque(id:number) { return (db.prepare("SELECT estoque_atual AS n FROM insumos WHERE id=?").get(id) as {n:number}).n; }

  it.each(["delivery","retirada"] as const)("inclui um guaraná grátis por pizza no pedido %s", (tipo) => {
    const pedido = abrirComanda(db,{tipo,usuarioAberturaId:usuarioId});
    expect(ativos(pedido.id)).toHaveLength(0);
    pizza(pedido.id); pizza(pedido.id);
    const brindes = ativos(pedido.id).filter((item) => item.bebidaPromocional);
    expect(brindes).toHaveLength(2);
    for (const brinde of brindes) expect(brinde).toMatchObject({produtoNome:"Guaraná 1 litro",quantidade:1,precoUnitarioCentavos:0});
    expect(buscarComandaComItens(db,pedido.id).totalCentavos).toBe(10000);
  });

  it("não concede brinde em pedido só de bebida, mesa ou balcão", () => {
    const refri = refrigerante("Coca-Cola 1 litro");
    for (const tipo of ["delivery","retirada","balcao","mesa"] as const) {
      const pedido = abrirComanda(db,{tipo,mesaId:tipo === "mesa" ? 1 : undefined,usuarioAberturaId:usuarioId});
      adicionarItemProduto(db,{comandaId:pedido.id,produtoId:refri.id,tamanhoId:refri.tamanho_id,criadoPorUsuarioId:usuarioId});
      expect(ativos(pedido.id).filter((item) => item.bebidaPromocional)).toHaveLength(0);
      if (tipo === "mesa" || tipo === "balcao") { pizza(pedido.id); expect(ativos(pedido.id).filter((item) => item.bebidaPromocional)).toHaveLength(0); }
    }
  });

  it("cobra exatamente R$3 na troca, sem mudar o preço normal e sem duplicar a cortesia", () => {
    const pedido = abrirComanda(db,{tipo:"retirada",usuarioAberturaId:usuarioId}); pizza(pedido.id); pizza(pedido.id);
    const refri = refrigerante("Coca-Cola 1 litro");
    const precoAntes = db.prepare("SELECT preco_centavos FROM produto_preco WHERE produto_id=?").get(refri.id);
    definirBebidaPromocional(db,pedido.id,"coca",usuarioId); definirBebidaPromocional(db,pedido.id,"coca",usuarioId);
    expect(ativos(pedido.id).filter((item) => item.bebidaPromocional)).toHaveLength(2);
    expect(ativos(pedido.id).find((item) => item.bebidaPromocional)).toMatchObject({produtoNome:"Coca-Cola 1 litro",precoUnitarioCentavos:300,quantidade:1});
    expect(buscarComandaComItens(db,pedido.id).totalCentavos).toBe(10600);
    expect(db.prepare("SELECT preco_centavos FROM produto_preco WHERE produto_id=?").get(refri.id)).toEqual(precoAntes);
    definirBebidaPromocional(db,pedido.id,"guarana",usuarioId);
    expect(buscarComandaComItens(db,pedido.id).totalCentavos).toBe(10000);
  });

  it("troca e cancelamento devolvem a bebida correta ao estoque", () => {
    const guarana = refrigerante("Guaraná 1 litro"), coca = refrigerante("Coca-Cola 1 litro");
    const g = criarInsumo(db,{nome:"Garrafas brinde guaraná",unidade:"un",estoqueInicial:10,estoqueMinimo:0},usuarioId);
    const c = criarInsumo(db,{nome:"Garrafas troca coca",unidade:"un",estoqueInicial:10,estoqueMinimo:0},usuarioId);
    salvarFichaTecnica(db,{entidadeTipo:"produto",entidadeId:guarana.id,itens:[{insumoId:g,quantidade:1}]},usuarioId);
    salvarFichaTecnica(db,{entidadeTipo:"produto",entidadeId:coca.id,itens:[{insumoId:c,quantidade:1}]},usuarioId);
    const pedido = abrirComanda(db,{tipo:"delivery",usuarioAberturaId:usuarioId}); const item = pizza(pedido.id);
    const segunda = pizza(pedido.id);
    expect([estoque(g),estoque(c)]).toEqual([8,10]);
    definirBebidaPromocional(db,pedido.id,"coca",usuarioId);
    expect([estoque(g),estoque(c)]).toEqual([10,8]);
    cancelarItem(db,item.id,"Cliente cancelou a pizza",usuarioId);
    expect([estoque(g),estoque(c)]).toEqual([10,9]);
    expect(ativos(pedido.id).filter((i) => i.bebidaPromocional)).toHaveLength(1);
    cancelarItem(db,segunda.id,"Cliente cancelou a outra pizza",usuarioId);
    expect([estoque(g),estoque(c)]).toEqual([10,10]);
    expect(ativos(pedido.id)).toHaveLength(0);
    pizza(pedido.id);
    expect(ativos(pedido.id).find((i) => i.bebidaPromocional)?.bebidaPromocional).toBe("coca");
  });

  it("permite recusar a cortesia e não recoloca ao adicionar mais pizzas", () => {
    const pedido = abrirComanda(db,{tipo:"retirada",usuarioAberturaId:usuarioId}); pizza(pedido.id);
    definirBebidaPromocional(db,pedido.id,"sem",usuarioId); pizza(pedido.id);
    expect(ativos(pedido.id).some((i) => i.bebidaPromocional)).toBe(false);
  });

  it("recalcula um pedido antigo com cortesia insuficiente sem duplicar brindes existentes", () => {
    const pedido = abrirComanda(db,{tipo:"delivery",usuarioAberturaId:usuarioId});
    pizza(pedido.id); pizza(pedido.id); pizza(pedido.id);
    const brindes = ativos(pedido.id).filter((i) => i.bebidaPromocional);
    cancelarItem(db,brindes[1].id,"Simula regra antiga",usuarioId,false);
    cancelarItem(db,brindes[2].id,"Simula regra antiga",usuarioId,false);
    definirBebidaPromocional(db,pedido.id,"guarana",usuarioId);
    definirBebidaPromocional(db,pedido.id,"guarana",usuarioId);
    const atuais = ativos(pedido.id).filter((i) => i.bebidaPromocional);
    expect(atuais).toHaveLength(3);
    expect(atuais[0].id).toBe(brindes[0].id);
    expect(buscarComandaComItens(db,pedido.id).totalCentavos).toBe(15000);
  });

  it("exclui pedido em aberto, libera a mesa, estorna estoque e preserva auditoria sem recebimento", () => {
    const insumo = criarInsumo(db,{nome:"Queijo teste cancelamento",unidade:"g",estoqueInicial:1000,estoqueMinimo:0},usuarioId);
    salvarFichaTecnica(db,{entidadeTipo:"sabor",entidadeId:saborId,itens:[{insumoId:insumo,quantidade:100}]},usuarioId);
    const pedido = abrirComanda(db,{tipo:"mesa",mesaId:1,usuarioAberturaId:usuarioId}); const item = pizza(pedido.id);
    expect(estoque(insumo)).toBeLessThan(1000);
    cancelarComanda(db,pedido.id,"Pedido lançado por engano",usuarioId);
    expect(buscarComandaPorId(db,pedido.id)).toBeNull();
    expect(listarComandasAbertas(db).some((p) => p.id === pedido.id)).toBe(false);
    expect(db.prepare("SELECT status FROM mesas WHERE id=1").get()).toEqual({status:"livre"});
    expect(db.prepare("SELECT cancelado_motivo FROM comanda_itens WHERE id=?").get(item.id)).toEqual({cancelado_motivo:"Pedido lançado por engano"});
    expect(estoque(insumo)).toBe(1000);
    expect(db.prepare("SELECT COUNT(*) AS n FROM pagamentos").get()).toEqual({n:0});
    expect(db.prepare("SELECT COUNT(*) AS n FROM auditoria WHERE acao='cancelar_comanda'").get()).toEqual({n:1});
  });

  it("cancela também um delivery com brinde sem tentar cancelar a mesma bebida duas vezes", () => {
    const pedido = abrirComanda(db,{tipo:"delivery",usuarioAberturaId:usuarioId}); pizza(pedido.id);
    expect(() => cancelarComanda(db,pedido.id,"Teste",usuarioId)).not.toThrow();
    expect(db.prepare("SELECT COUNT(*) AS n FROM comanda_itens WHERE comanda_id=? AND cancelado_em IS NULL").get(pedido.id)).toEqual({n:0});
  });

  it("recusa exclusão de pedido pago e alterações de itens após o fechamento", () => {
    const pedido = abrirComanda(db,{tipo:"retirada",usuarioAberturaId:usuarioId}); pizza(pedido.id); abrirCaixa(db,0,usuarioId);
    fecharComanda(db,{comandaId:pedido.id,taxaServicoAceita:false,pagamentos:[{forma:"dinheiro",valorCentavos:5000}]},usuarioId);
    expect(() => cancelarComanda(db,pedido.id,"Excluir",usuarioId)).toThrow("aberto");
    expect(() => pizza(pedido.id)).toThrow("aberto");
    expect(() => definirBebidaPromocional(db,pedido.id,"coca",usuarioId)).toThrow("aberto");
    expect(db.prepare("SELECT SUM(valor_centavos) AS n FROM pagamentos").get()).toEqual({n:5000});
  });

  it("não reimprime automaticamente um pedido excluído que aguardava a impressora", () => {
    const pedido = abrirComanda(db,{tipo:"retirada",usuarioAberturaId:usuarioId}); pizza(pedido.id);
    const impressora = salvarImpressora(db,{destino:"cozinha",nome:"Teste cozinha",tipoConexao:"rede",host:"127.0.0.1",porta:9100});
    const job = enfileirarImpressao(db,{impressoraId:impressora.id,comandaId:pedido.id,tipo:"cozinha",conteudo:Buffer.from("Pedido")});
    marcarFalhou(db,job,"Impressora desligada");
    expect(listarJobsParaRetry(db).map((item) => item.id)).toContain(job);
    cancelarComanda(db,pedido.id,"Pedido duplicado",usuarioId);
    expect(listarJobsParaRetry(db).map((item) => item.id)).not.toContain(job);
    expect(buscarJobParaEnviar(db,job)).toBeNull();
  });

  it("não apaga nem estorna silenciosamente itens já entregues", () => {
    const pedido = abrirComanda(db,{tipo:"retirada",usuarioAberturaId:usuarioId}); const item = pizza(pedido.id);
    atualizarStatusItem(db,item.id,"em_preparo",usuarioId); atualizarStatusItem(db,item.id,"pronto",usuarioId); atualizarStatusItem(db,item.id,"entregue",usuarioId);
    expect(() => cancelarComanda(db,pedido.id,"Teste",usuarioId)).toThrow("entregues");
    expect(buscarComandaPorId(db,pedido.id)?.status).toBe("aberta");
    expect(ativos(pedido.id)).toHaveLength(2);
  });

  it("busca todos os Marcos pelo nome e também por telefone", () => {
    const a = criarCliente(db,{nome:"Marcos Silva",telefone:"11987654321"});
    const b = criarCliente(db,{nome:"Marcos Souza",telefone:"11976543210"});
    criarCliente(db,{nome:"Maria",telefone:"11965432109"});
    expect(buscarClientes(db,"marcos").map((c) => c.id).sort()).toEqual([a.id,b.id].sort());
    expect(buscarClientes(db,"11987654321").map((c) => c.id)).toEqual([a.id]);
  });
});
