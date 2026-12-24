import { describe,it,expect } from "vitest";
import { openDatabase } from "./database";
import { aplicarCardapioCastelinho } from "./cardapioCastelinho";
import { buscarCardapio,criarProduto,atualizarTamanho,atualizarPrecoBorda } from "./repositories/cardapio";
import { calcularPrecoPreviewPizza } from "./repositories/comandas";
import { salvarImpressora } from "./repositories/impressoras";
import { buscarJobParaEnviar,enfileirarImpressao,listarJobsParaRetry,marcarFalhou } from "./repositories/filaImpressao";

describe("Atualização do cardápio real da pizzaria",()=>{
  it("importa as fotos, remove clientes de demonstração e mantém alterações posteriores",()=>{
    const db=openDatabase(":memory:");
    try {
      db.prepare("INSERT INTO clientes(nome,telefone,telefone_normalizado) VALUES('Cliente real','11999999999','11999999999')").run();
      aplicarCardapioCastelinho(db);
      const c=buscarCardapio(db);
      expect(c.categorias.find(x=>x.tipo==="pizza_salgada")?.sabores).toHaveLength(63);
      expect(c.categorias.find(x=>x.tipo==="pizza_doce")?.sabores).toHaveLength(4);
      expect(c.categorias.flatMap(x=>x.produtos)).toHaveLength(59);
      expect(c.tamanhos.filter(t=>t.ativo&&t.codigo!=="unico").map(t=>[t.nome,t.fatias,t.maxSabores])).toEqual([["Pequena",6,2],["Média",8,2],["Grande",10,3]]);
      expect(db.prepare("SELECT nome FROM clientes WHERE deleted_at IS NULL").all()).toEqual([{nome:"Cliente real"}]);
      expect(c.bordas.map(b=>b.nome).sort()).toEqual(["Queijo","Catupiry","Calabresa","Cheddar","Nutella"].sort());
      expect(c.bordas.every(b=>!b.ativo&&!b.precoDefinido)).toBe(true);
      const refri=c.categorias.flatMap(x=>x.produtos).find(p=>p.nome==="Refrigerantes em lata")!;
      expect(refri.precos[0].precoCentavos).toBe(600);
      db.prepare("UPDATE produto_preco SET preco_centavos=750 WHERE produto_id=?").run(refri.id);
      aplicarCardapioCastelinho(db);
      expect((db.prepare("SELECT preco_centavos FROM produto_preco WHERE produto_id=?").get(refri.id) as any).preco_centavos).toBe(750);
    } finally {db.close();}
  });
  it("calcula os sabores especiais por fração e aplica os limites configurados",()=>{
    const db=openDatabase(":memory:");
    try {
      aplicarCardapioCastelinho(db);const c=buscarCardapio(db),pizza=c.categorias.find(x=>x.tipo==="pizza_salgada")!;
      const ids=["Mussarela","Calabresa","Carne seca"].map(n=>pizza.sabores.find(s=>s.nome.toLowerCase()===n.toLowerCase())!.id);
      const p=c.tamanhos.find(t=>t.codigo==="pequena")!,g=c.tamanhos.find(t=>t.codigo==="grande")!;
      expect(calcularPrecoPreviewPizza(db,{tamanhoId:p.id,saborIds:[ids[0]]})).toBe(5000);
      expect(calcularPrecoPreviewPizza(db,{tamanhoId:p.id,saborIds:[ids[0],ids[2]]})).toBe(7000);
      expect(calcularPrecoPreviewPizza(db,{tamanhoId:p.id,saborIds:[ids[2]]})).toBe(9000);
      expect(calcularPrecoPreviewPizza(db,{tamanhoId:g.id,saborIds:ids})).toBe(7833);
      expect(()=>calcularPrecoPreviewPizza(db,{tamanhoId:p.id,saborIds:ids})).toThrow("até 2");
      atualizarTamanho(db,{id:p.id,nome:"Pequena personalizada",fatias:6,maxSabores:1,ativo:true},1);
      expect(()=>calcularPrecoPreviewPizza(db,{tamanhoId:p.id,saborIds:ids.slice(0,2)})).toThrow("até 1");
      const borda=c.bordas[0];expect(()=>calcularPrecoPreviewPizza(db,{tamanhoId:p.id,saborIds:[ids[0]],bordaId:borda.id})).toThrow();
      atualizarPrecoBorda(db,borda.id,800,1);
      expect(calcularPrecoPreviewPizza(db,{tamanhoId:p.id,saborIds:[ids[0]],bordaId:borda.id})).toBe(5800);
    } finally {db.close();}
  });
  it("preserva vendas, preço gravado, fichas técnicas e saldo dos itens equivalentes",()=>{
    const db=openDatabase(":memory:");
    try {
      const sabor=(db.prepare("SELECT id FROM sabores WHERE nome='Mussarela'").get() as any).id;
      const t=(db.prepare("SELECT id FROM tamanhos WHERE codigo='broto'").get() as any).id;
      const comanda=Number(db.prepare("INSERT INTO comandas(tipo,usuario_abertura_id) VALUES('balcao',1)").run().lastInsertRowid);
      db.prepare("INSERT INTO comanda_itens(comanda_id,tipo,tamanho_id,quantidade,preco_unitario_centavos,criado_por_usuario_id) VALUES(?,'pizza',?,1,2800,1)").run(comanda,t);
      const insumo=Number(db.prepare("INSERT INTO insumos(nome,unidade,estoque_atual,estoque_minimo) VALUES('Queijo real','g',3500,100)").run().lastInsertRowid);
      db.prepare("INSERT INTO ficha_tecnica(entidade_tipo,entidade_id,insumo_id,quantidade) VALUES('sabor',?,?,200)").run(sabor,insumo);
      aplicarCardapioCastelinho(db);
      expect((db.prepare("SELECT preco_unitario_centavos FROM comanda_itens WHERE comanda_id=?").get(comanda) as any).preco_unitario_centavos).toBe(2800);
      expect((db.prepare("SELECT estoque_atual FROM insumos WHERE id=?").get(insumo) as any).estoque_atual).toBe(3500);
      expect((db.prepare("SELECT quantidade FROM ficha_tecnica WHERE entidade_id=? AND insumo_id=?").get(sabor,insumo) as any).quantidade).toBe(200);
      expect((db.prepare("SELECT id FROM sabores WHERE nome='Mussarela'").get() as any).id).toBe(sabor);
    } finally {db.close();}
  });
});

describe("Cadastro de bebidas e impressão no Windows",()=>{
  it("grava bebida e preço juntos, sem deixar cadastro parcial quando o preço é inválido",()=>{
    const db=openDatabase(":memory:");try{
      const cat=buscarCardapio(db).categorias.find(c=>c.nome==="Bebidas")!;
      const id=criarProduto(db,{categoriaId:cat.id,nome:"Bebida personalizada",precoCentavos:850},1);
      expect(buscarCardapio(db).categorias.flatMap(c=>c.produtos).find(p=>p.id===id)?.precos[0].precoCentavos).toBe(850);
      expect(()=>criarProduto(db,{categoriaId:cat.id,nome:"Não deve existir",precoCentavos:-1},1)).toThrow();
      expect(db.prepare("SELECT id FROM produtos WHERE nome='Não deve existir'").get()).toBeUndefined();
    }finally{db.close();}
  });
  it("preserva a fila ao trocar para o spooler e evita reenviar automaticamente um documento ao Windows",()=>{
    const db=openDatabase(":memory:");try{
      const serial=salvarImpressora(db,{destino:"caixa",nome:"Caixa",tipoConexao:"serial",caminhoSerial:"COM4",baudRate:115200});
      const job=enfileirarImpressao(db,{impressoraId:serial.id,comandaId:null,tipo:"conta",conteudo:Buffer.from("teste")});
      salvarImpressora(db,{destino:"caixa",nome:"Caixa",tipoConexao:"windows",nomeWindows:"Daruma DR700 Spooler",papelMm:80});
      const atualizado=buscarJobParaEnviar(db,job)!;
      expect(atualizado.impressoraTipoConexao).toBe("windows");
      expect(atualizado.impressoraNomeWindows).toBe("Daruma DR700 Spooler");
      expect(atualizado.impressoraCaminhoSerial).toBeNull();
      marcarFalhou(db,job,"Windows não confirmou o recebimento");
      expect(listarJobsParaRetry(db)).toHaveLength(0);
    }finally{db.close();}
  });
});
