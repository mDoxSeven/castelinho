import { configurarPedido, listarDeliveryEmAndamento } from "./repositories/comandas";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { openDatabase } from "./database";
import { relatorioDiario } from "./repositories/relatorios";
import { abrirCaixa, registrarMovimentoCaixa } from "./repositories/caixa";
import {
  abrirComanda,
  adicionarItemProduto,
  adicionarItemPizza,
  buscarComandaComItens,
  cancelarItem,
  fecharComanda,
} from "./repositories/comandas";
import type { SqliteDatabase } from "./index";

describe("relatório diário com caixa contínuo", () => {
  let db: SqliteDatabase;
  let usuarioId: number;
  beforeEach(() => {
    db = openDatabase(":memory:");
    usuarioId = (
      db
        .prepare("SELECT id FROM usuarios WHERE nome = 'Admin Castelinho'")
        .get() as { id: number }
    ).id;
    abrirCaixa(db, 5000, usuarioId);
  });
  afterEach(() => db.close());

  function vender(dataIso: string, online = 0, credito = false): void {
    const comanda = abrirComanda(db, {
      tipo: "balcao",
      usuarioAberturaId: usuarioId,
    });
    const produto = db
      .prepare("SELECT id FROM produtos WHERE nome = 'Coca-Cola Lata 350ml'")
      .get() as { id: number };
    const tamanho = db
      .prepare("SELECT id FROM tamanhos WHERE codigo = 'unico'")
      .get() as { id: number };
    adicionarItemProduto(db, {
      comandaId: comanda.id,
      produtoId: produto.id,
      tamanhoId: tamanho.id,
      criadoPorUsuarioId: usuarioId,
    });
    fecharComanda(
      db,
      {
        comandaId: comanda.id,
        pagamentos: credito ? [{forma: "credito", valorCentavos: 600}] : online > 0 ? [{ forma: "online", valorCentavos: online }, { forma: "pix", valorCentavos: 600 - online }] : [{ forma: "pix", valorCentavos: 600 }],
        taxaServicoAceita: false,
      },
      usuarioId,
    );
    const instante = new Date(dataIso + "T12:00:00").toISOString();
    db.prepare("UPDATE pagamentos SET created_at = ? WHERE comanda_id = ?").run(
      instante,
      comanda.id,
    );
    db.prepare("UPDATE comandas SET fechada_em = ? WHERE id = ?").run(
      instante,
      comanda.id,
    );
  }

  it("mantem etapas do delivery depois de receber e retira da fila ao entregar", () => {
    const pedido = abrirComanda(db, {tipo: "delivery", usuarioAberturaId: usuarioId});
    configurarPedido(db, pedido.id, "pix", "cozinha", usuarioId);
    expect(listarDeliveryEmAndamento(db).find(p => p.id === pedido.id)?.etapaEntrega).toBe("cozinha");
    db.prepare("UPDATE comandas SET status='fechada' WHERE id=?").run(pedido.id);
    configurarPedido(db, pedido.id, "pix", "saiu_entrega", usuarioId);
    expect(listarDeliveryEmAndamento(db).some(p => p.id === pedido.id)).toBe(true);
    configurarPedido(db, pedido.id, "pix", "entregue", usuarioId);
    expect(listarDeliveryEmAndamento(db).some(p => p.id === pedido.id)).toBe(false);
  });

  it("registra credito com acrescimo no relatorio", () => {
    vender("2026-11-17", 0, true);
    const relatorio = relatorioDiario(db, "2026-11-17");
    expect(relatorio.vendas.totalVendidoCentavos).toBe(630);
    expect(relatorio.financeiro.taxaOnlineCentavos).toBe(0);
    expect(db.prepare("SELECT acrescimo_credito_centavos FROM pagamentos").get()).toEqual({acrescimo_credito_centavos: 30});
  });

  it("desconta a taxa apenas da parcela online e arredonda por pagamento", () => {
    vender("2026-11-17", 255);
    vender("2026-11-17", 255);
    const { financeiro, vendas } = relatorioDiario(db, "2026-11-17");
    expect(vendas.totalVendidoCentavos).toBe(1200);
    expect(financeiro.taxaOnlineCentavos).toBe(52);
    expect(financeiro.lucroLiquidoCentavos).toBe(financeiro.lucroBrutoCentavos - 52);
  });

  it("separa dias de uma mesma sessão aberta e combina pagamentos e custos", () => {
    vender("2026-11-16");
    vender("2026-11-17");
    const relatorio = relatorioDiario(db, "2026-11-17");
    expect(relatorio.vendas.totalVendidoCentavos).toBe(600);
    expect(relatorio.financeiro.vendasCentavos).toBe(600);
    expect(relatorio.vendas.numeroComandas).toBe(1);
    expect(db.prepare("SELECT status FROM caixa_sessoes").get()).toEqual({
      status: "aberta",
    });
  });

  it("seleciona movimentos e pedidos abertos somente do dia escolhido", () => {
    const sessao = db.prepare("SELECT id FROM caixa_sessoes").get() as {
      id: number;
    };
    registrarMovimentoCaixa(
      db,
      sessao.id,
      { tipo: "suprimento", valorCentavos: 2500, motivo: "Troco" },
      usuarioId,
    );
    db.prepare("UPDATE caixa_movimentos SET created_at = ?").run(
      new Date("2026-11-16T12:00:00").toISOString(),
    );
    registrarMovimentoCaixa(
      db,
      sessao.id,
      { tipo: "sangria", valorCentavos: 500, motivo: "Retirada" },
      usuarioId,
    );
    db.prepare(
      "UPDATE caixa_movimentos SET created_at = ? WHERE tipo = 'sangria'",
    ).run(new Date("2026-11-17T12:00:00").toISOString());
    abrirComanda(db, { tipo: "balcao", usuarioAberturaId: usuarioId });
    db.prepare("UPDATE comandas SET aberta_em = ?").run(
      new Date("2026-11-17T12:00:00").toISOString(),
    );
    expect(relatorioDiario(db, "2026-11-17")).toMatchObject({
      suprimentosCentavos: 0,
      sangriasCentavos: 500,
      pedidosAbertos: 1,
    });
    expect(relatorioDiario(db, "2026-11-16")).toMatchObject({
      suprimentosCentavos: 2500,
      sangriasCentavos: 0,
      pedidosAbertos: 0,
    });
  });

  it.each(["2026-02-30", "2026-13-01", "17/11/2026", "", "2026-11-17extra"])(
    "recusa a data inválida %s",
    (data) => {
      expect(() => relatorioDiario(db, data)).toThrow("data válida");
    },
  );

  it('conta quantidades por tamanho sem duplicar meio a meio ou pagamentos divididos',()=>{
    const comanda=abrirComanda(db,{tipo:'balcao',usuarioAberturaId:usuarioId});
    const tamanhos=db.prepare("SELECT id,nome FROM tamanhos WHERE codigo IN ('media','grande') ORDER BY ordem").all() as Array<{id:number;nome:string}>;
    const sabores=db.prepare('SELECT id FROM sabores LIMIT 2').all() as Array<{id:number}>;
    const media=adicionarItemPizza(db,{comandaId:comanda.id,tamanhoId:tamanhos[0].id,saborIds:sabores.map(s=>s.id),criadoPorUsuarioId:usuarioId});
    const grande=adicionarItemPizza(db,{comandaId:comanda.id,tamanhoId:tamanhos[1].id,saborIds:[sabores[0].id],criadoPorUsuarioId:usuarioId});
    const cancelada=adicionarItemPizza(db,{comandaId:comanda.id,tamanhoId:tamanhos[0].id,saborIds:[sabores[0].id],criadoPorUsuarioId:usuarioId});
    cancelarItem(db,cancelada.id,'Teste de item cancelado',usuarioId);
    db.prepare('UPDATE comanda_itens SET quantidade=? WHERE id=?').run(8,media.id);
    db.prepare('UPDATE comanda_itens SET quantidade=? WHERE id=?').run(5,grande.id);
    const produto=db.prepare("SELECT pp.produto_id,pp.tamanho_id FROM produto_preco pp JOIN produtos p ON p.id=pp.produto_id WHERE p.nome='Coca-Cola Lata 350ml'").get() as {produto_id:number;tamanho_id:number};
    adicionarItemProduto(db,{comandaId:comanda.id,produtoId:produto.produto_id,tamanhoId:produto.tamanho_id,quantidade:3,criadoPorUsuarioId:usuarioId});
    const total=buscarComandaComItens(db,comanda.id).totalCentavos,parte=Math.floor(total/2);
    fecharComanda(db,{comandaId:comanda.id,taxaServicoAceita:false,pagamentos:[{forma:'pix',valorCentavos:parte},{forma:'dinheiro',valorCentavos:total-parte}]},usuarioId);
    const instante=new Date('2026-11-17T12:00:00').toISOString();
    db.prepare('UPDATE comandas SET fechada_em=? WHERE id=?').run(instante,comanda.id);
    db.prepare('UPDATE pagamentos SET created_at=? WHERE comanda_id=?').run(instante,comanda.id);
    const aberta=abrirComanda(db,{tipo:'balcao',usuarioAberturaId:usuarioId});
    adicionarItemPizza(db,{comandaId:aberta.id,tamanhoId:tamanhos[0].id,saborIds:[sabores[0].id],criadoPorUsuarioId:usuarioId});
    const relatorio=relatorioDiario(db,'2026-11-17');
    expect(relatorio.vendas.numeroComandas).toBe(1);
    expect(relatorio.itensVendidos.quantidadePizzas).toBe(13);
    expect(relatorio.itensVendidos.quantidadeProdutos).toBe(3);
    expect(relatorio.itensVendidos.pizzasPorTamanho.find(t=>t.tamanhoId===tamanhos[0].id)?.quantidade).toBe(8);
    expect(relatorio.itensVendidos.pizzasPorTamanho.find(t=>t.tamanhoId===tamanhos[1].id)?.quantidade).toBe(5);
    expect(relatorio.itensVendidos.saboresPorTamanho.reduce((n,s)=>n+s.quantidadeEquivalente,0)).toBe(13);
    expect(relatorio.itensVendidos.saboresPorTamanho.filter(s=>s.tamanhoNome===tamanhos[0].nome).map(s=>s.quantidadeEquivalente)).toEqual([4,4]);
    expect(relatorioDiario(db,'2026-11-18').itensVendidos.quantidadePizzas).toBe(0);
  });
});
