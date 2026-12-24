import {beforeEach,afterEach,describe,it,expect} from 'vitest';
import {openDatabase} from './database';
import {listarMesas,liberarMesa} from './repositories/mesas';
import {abrirComanda,adicionarItemProduto,buscarComandaComItens} from './repositories/comandas';
import type {SqliteDatabase} from './index';

describe('liberação de mesa sem perder consumo',()=>{
  let db:SqliteDatabase,usuarioId:number,mesaId:number;
  beforeEach(()=>{db=openDatabase(':memory:');usuarioId=(db.prepare('SELECT id FROM usuarios LIMIT 1').get() as {id:number}).id;mesaId=listarMesas(db)[0].id;});
  afterEach(()=>db.close());
  it('encerra uma abertura vazia e permite outro atendimento sem criar pagamento',()=>{
    const comanda=abrirComanda(db,{tipo:'mesa',mesaId,usuarioAberturaId:usuarioId});
    expect(liberarMesa(db,mesaId,usuarioId,comanda.id)).toMatchObject({mesa:{status:'livre'},comandaBalcaoId:null});
    expect(buscarComandaComItens(db,comanda.id).status).toBe('fechada');
    expect(db.prepare('SELECT COUNT(*) AS n FROM pagamentos').get()).toEqual({n:0});
    expect(abrirComanda(db,{tipo:'mesa',mesaId,usuarioAberturaId:usuarioId}).id).not.toBe(comanda.id);
  });
  it('mantém itens, valor e dívida da comanda no balcão',()=>{
    const comanda=abrirComanda(db,{tipo:'mesa',mesaId,usuarioAberturaId:usuarioId});
    const produto=db.prepare('SELECT produto_id,tamanho_id FROM produto_preco LIMIT 1').get() as {produto_id:number;tamanho_id:number};
    adicionarItemProduto(db,{comandaId:comanda.id,produtoId:produto.produto_id,tamanhoId:produto.tamanho_id,quantidade:2,criadoPorUsuarioId:usuarioId});
    const antes=buscarComandaComItens(db,comanda.id);
    expect(liberarMesa(db,mesaId,usuarioId,comanda.id).comandaBalcaoId).toBe(comanda.id);
    expect(buscarComandaComItens(db,comanda.id)).toMatchObject({tipo:'balcao',mesaId:null,status:'aberta',totalCentavos:antes.totalCentavos,itens:antes.itens});
    expect(db.prepare('SELECT COUNT(*) AS n FROM pagamentos').get()).toEqual({n:0});
    expect(db.prepare("SELECT COUNT(*) AS n FROM auditoria WHERE acao='liberar_mesa'").get()).toEqual({n:1});
  });
  it('recusa uma tela antiga para não liberar a comanda de outro atendimento',()=>{
    const primeira=abrirComanda(db,{tipo:'mesa',mesaId,usuarioAberturaId:usuarioId});
    liberarMesa(db,mesaId,usuarioId,primeira.id);
    const segunda=abrirComanda(db,{tipo:'mesa',mesaId,usuarioAberturaId:usuarioId});
    expect(()=>liberarMesa(db,mesaId,usuarioId,primeira.id)).toThrow('mudou');
    expect(buscarComandaComItens(db,segunda.id)).toMatchObject({tipo:'mesa',mesaId,status:'aberta'});
  });
  it('corrige o estado de uma mesa sem comanda aberta e recusa IDs inválidos',()=>{
    db.prepare("UPDATE mesas SET status='ocupada' WHERE id=?").run(mesaId);
    expect(liberarMesa(db,mesaId,usuarioId,null).mesa.status).toBe('livre');
    expect(()=>liberarMesa(db,-1,usuarioId,null)).toThrow('inválida');
  });
});
