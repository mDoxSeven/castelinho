import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { autenticarPorPin, alterarPinUsuario, listarMesas, openDatabase, salvarImpressora, buscarComandaComItens, type SqliteDatabase } from "@castelinho/db";
import type { FastifyInstance } from "fastify";
import { assinarMesa } from "./mesaQr";
import { criarServidorHttp } from "./server";
import {enviarParaImpressoraRede} from '@castelinho/printing';
import * as realtime from './realtime';

vi.mock('@castelinho/printing',async original=>({...await original<typeof import('@castelinho/printing')>(),enviarParaImpressoraRede:vi.fn().mockResolvedValue({ok:true})}));

describe("API local do Castelinho", () => {
  let db: SqliteDatabase;
  let servidor: FastifyInstance;

  beforeEach(async () => {
    vi.clearAllMocks();
    db = openDatabase(":memory:");
    servidor = await criarServidorHttp(db);
  });
  afterEach(async () => {
    await servidor?.close();
    db?.close();
  });

  it("reserva o painel da cozinha para a sessão do terminal autorizado", async () => {
    expect((await servidor.inject({ method: "GET", url: "/api/kds" })).statusCode).toBe(401);
    const entrar = (url: string, pin: string) => servidor.inject({ method: "POST", url, payload: { pin } });
    expect((await entrar("/api/kds/login", "1010")).statusCode).toBe(403);
    alterarPinUsuario(db, autenticarPorPin(db, "1010")!, "697415");
    const garcom = await entrar("/api/garcom/login", "697415");
    expect(garcom.statusCode).toBe(200);
    expect((await servidor.inject({
      method: "GET", url: "/api/kds", headers: { authorization: `Bearer ${garcom.json().token}` },
    })).statusCode).toBe(401);
    const cozinha = await entrar("/api/kds/login", "697415");
    expect(cozinha.statusCode).toBe(200);
    expect((await servidor.inject({
      method: "GET", url: "/api/kds", headers: { authorization: `Bearer ${cozinha.json().token}` },
    })).statusCode).toBe(200);
  });

  it("exige o QR da mesa e limita chamados repetidos", async () => {
    const mesa = listarMesas(db)[0]!;
    const url = `/api/mesas/${mesa.id}/chamar-garcom`;
    expect((await servidor.inject({ method: "POST", url })).statusCode).toBe(403);
    const headers = { "x-mesa-assinatura": assinarMesa(db, mesa.id) };
    expect((await servidor.inject({ method: "POST", url, headers })).statusCode).toBe(200);
    expect((await servidor.inject({ method: "POST", url, headers })).statusCode).toBe(200);
    expect((await servidor.inject({ method: "POST", url, headers })).statusCode).toBe(429);
  });

  async function sessao(){
    alterarPinUsuario(db,autenticarPorPin(db,'1010')!,'697415');
    const login=await servidor.inject({method:'POST',url:'/api/garcom/login',payload:{pin:'697415'}});
    expect(login.statusCode).toBe(200);
    return {authorization:'Bearer '+login.json().token};
  }

  it('recebe pizza e bebida, avisa o computador e imprime só a nova rodada no modelo cozinha',async()=>{
    const aviso=vi.spyOn(realtime,'broadcastRealtime');
    const headers=await sessao(),mesa=listarMesas(db)[0]!;
    const aberta=await servidor.inject({method:'POST',url:`/api/garcom/mesas/${mesa.id}/abrir`,headers});
    const comanda=aberta.json();
    const tamanho=db.prepare("SELECT id FROM tamanhos WHERE codigo='media'").get() as {id:number};
    const sabor=db.prepare('SELECT id FROM sabores LIMIT 1').get() as {id:number};
    const produto=db.prepare("SELECT pp.produto_id,pp.tamanho_id FROM produto_preco pp JOIN produtos p ON p.id=pp.produto_id WHERE p.nome='Coca-Cola Lata 350ml'").get() as {produto_id:number;tamanho_id:number};
    // Pizzarias com uma única impressora usam a do caixa, conservando a via de cozinha.
    salvarImpressora(db,{nome:'Impressora única',destino:'caixa',tipoConexao:'rede',host:'127.0.0.1',porta:9100});
    const pizza={tipo:'pizza',tamanhoId:tamanho.id,saborIds:[sabor.id]};
    const resposta=await servidor.inject({method:'POST',url:`/api/garcom/comandas/${comanda.id}/itens`,headers,payload:{itens:[pizza,{tipo:'produto',produtoId:produto.produto_id,tamanhoId:produto.tamanho_id,quantidade:2}]}});
    expect(resposta.statusCode).toBe(200);expect(resposta.json().impressao.impresso).toBe(true);
    expect(buscarComandaComItens(db,comanda.id).itens).toHaveLength(2);
    expect(aviso).toHaveBeenCalledWith('garcom.pedido_lancado',expect.objectContaining({comandaId:comanda.id,mesaId:mesa.id}));
    const nova=await servidor.inject({method:'POST',url:`/api/garcom/comandas/${comanda.id}/itens`,headers,payload:{itens:[pizza]}});
    expect(nova.statusCode).toBe(200);
    const jobs=db.prepare('SELECT tipo,status,conteudo FROM fila_impressao ORDER BY id').all() as Array<{tipo:string;status:string;conteudo:Buffer}>;
    expect(jobs).toHaveLength(2);expect(jobs.every(job=>job.tipo==='cozinha'&&job.status==='impresso')).toBe(true);
    expect(jobs[0]!.conteudo.toString('latin1')).toContain('MESA');
    expect(jobs[0]!.conteudo.toString('latin1')).toContain('Coca-Cola');
    expect(jobs[1]!.conteudo.toString('latin1')).not.toContain('Coca-Cola');
    expect(jobs[0]!.conteudo.toString('latin1')).toContain('R$');
    expect(jobs[0]!.conteudo.toString('latin1')).toContain('Pizza');
    expect(jobs[0]!.conteudo.toString('latin1')).toContain('Mussarela');
    expect(enviarParaImpressoraRede).toHaveBeenCalledTimes(2);
    aviso.mockRestore();
  });

  it('mantém o pedido e a fila para nova tentativa quando a impressora falha',async()=>{
    vi.mocked(enviarParaImpressoraRede).mockResolvedValueOnce({ok:false,erro:'Sem papel'});
    const headers=await sessao(),mesa=listarMesas(db)[0]!;
    const aberta=await servidor.inject({method:'POST',url:`/api/garcom/mesas/${mesa.id}/abrir`,headers});
    const comanda=aberta.json(),produto=db.prepare('SELECT produto_id,tamanho_id FROM produto_preco LIMIT 1').get() as {produto_id:number;tamanho_id:number};
    salvarImpressora(db,{nome:'Cozinha',destino:'cozinha',tipoConexao:'rede',host:'127.0.0.1',porta:9100});
    const resposta=await servidor.inject({method:'POST',url:`/api/garcom/comandas/${comanda.id}/itens`,headers,payload:{itens:[{tipo:'produto',produtoId:produto.produto_id,tamanhoId:produto.tamanho_id,quantidade:1}]}});
    expect(resposta.statusCode).toBe(200);expect(resposta.json().impressao.impresso).toBe(false);
    expect(buscarComandaComItens(db,comanda.id).itens).toHaveLength(1);
    expect(db.prepare('SELECT tipo,status FROM fila_impressao').get()).toEqual({tipo:'cozinha',status:'falhou'});
  });

  it('libera mesa apenas com sessão e com a comanda esperada',async()=>{
    const headers=await sessao(),mesa=listarMesas(db)[0]!;
    const comanda=(await servidor.inject({method:'POST',url:`/api/garcom/mesas/${mesa.id}/abrir`,headers})).json();
    const url=`/api/garcom/mesas/${mesa.id}/liberar`;
    expect((await servidor.inject({method:'POST',url,payload:{comandaId:comanda.id}})).statusCode).toBe(401);
    expect((await servidor.inject({method:'POST',url,headers,payload:{comandaId:comanda.id+1}})).statusCode).toBe(400);
    expect((await servidor.inject({method:'POST',url,headers,payload:{comandaId:comanda.id}})).json()).toMatchObject({mesa:{status:'livre'}});
  });
});

