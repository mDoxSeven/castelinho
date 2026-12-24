import type Database from "better-sqlite3";
import { sincronizarBebidasDoCardapio } from "./repositories/estoque";

export const VERSAO_CARDAPIO_CASTELINHO = "2026-11-23";
const CHAVE = "cardapio.castelinho.versao";

// Transcrição das três páginas de pizzas enviadas pela pizzaria, na numeração original.
export const SABORES_CASTELINHO: Array<[string, string, boolean?]> = [
  ["Costela supreme", "Costela bovina, mussarela e barbecue.", true],
  ["Argentina", "Presunto, ovos, milho, bacon, cebola e mussarela."],
  ["Americana", "Presunto, bacon, ovos, cebola e mussarela."],
  ["Alemã", "Mussarela, bacon e cebola."],
  ["Atum", "Atum e cebola fatiada."],
  ["Atum II", "Atum com cebola e mussarela."],
  ["Atum com mussarela", "Atum e mussarela."],
  ["À moda do chefe", "Presunto, ovos, cebola, catupiry e bacon."],
  ["À moda da casa", "Frango, calabresa moída, cebola, tomate e mussarela."],
  ["Baiana", "Calabresa moída, parmesão ralado, ovos, tomate, cebola e pimenta."],
  ["Bacon", "Bacon fatiado coberto com mussarela."],
  ["Bacon com catupiry", "Catupiry, bacon e parmesão ralado."],
  ["Bauru", "Mussarela, presunto e tomate."],
  ["Barcelona", "Lombo, milho, cebola e catupiry."],
  ["Brasileira", "Atum, ovos, cebola, catupiry e mussarela."],
  ["Carmela", "Presunto, milho, catupiry e mussarela."],
  ["Canadá", "Lombo canadense, cebola, bacon e mussarela."],
  ["Calabresa com catupiry", "Calabresa fatiada, parmesão e catupiry."],
  ["Calabresa com mussarela", "Calabresa fatiada coberta com mussarela."],
  ["Calamussa", "Calabresa fatiada, mussarela e rodelas de tomate."],
  ["Calabresa", "Calabresa fatiada e cebola."],
  ["Calabresa II", "Calabresa com mussarela e cebola."],
  ["Carne seca", "Carne seca, cebola e mussarela.", true],
  ["Carioca", "Calabresa, milho verde e catupiry."],
  ["Castelinho", "Mussarela, calabresa, ovos, milho, cebola e catupiry."],
  ["Camarão", "Camarão, cebola e mussarela.", true],
  ["Crocante", "Mussarela e batata palha."],
  ["Da hora", "Catupiry, mussarela, calabresa e cebola."],
  ["Dois queijos", "Mussarela e catupiry."],
  ["Especial", "Frango, ovos, milho, catupiry e mussarela."],
  ["Firenze", "Atum, ovos, cebola e mussarela."],
  ["Frango caipira", "Frango, milho e mussarela."],
  ["Frango com catupiry", "Frango desfiado coberto com catupiry."],
  ["Frango com queijo", "Frango com queijo."],
  ["Francesa", "Mussarela, presunto, milho, bacon e cebola."],
  ["Florença", "Mussarela, presunto, atum, ovos e catupiry."],
  ["Gostosa", "Frango, ovos, milho, cebola e mussarela."],
  ["Italiana", "Salame tipo italiano, bacon, cebola e mussarela."],
  ["Lombo com catupiry", "Lombo defumado coberto com catupiry."],
  ["Lombo com mussarela", "Lombo defumado coberto com mussarela."],
  ["Mexicana", "Calabresa, pimenta, cebola, ovos e mussarela."],
  ["Mineira", "Mussarela, milho, salame italiano, presunto, cebola e parmesão ralado."],
  ["Moda do papa", "Catupiry, calabresa moída, pimenta, bacon e cebola."],
  ["Mussarela", "Mussarela especial."],
  ["Marguerita", "Mussarela, tomate, manjericão e parmesão."],
  ["Napolitana", "Mussarela, parmesão ralado e rodelas de tomate."],
  ["Nordestina", "Carne seca, milho, ovos, bacon, mussarela e catupiry.", true],
  ["Paulista", "Mussarela, calabresa, rodelas de tomate e cebola."],
  ["Oba oba", "Frango, bacon e mussarela."],
  ["Peito de peru", "Peito de peru com catupiry ou mussarela."],
  ["Peruana", "Atum, milho, cebola, ovos e mussarela."],
  ["Pepperoni", "Mussarela e salame tipo italiano."],
  ["Portuguesa", "Mussarela, presunto, calabresa, ovos e cebola."],
  ["Quatro queijos", "Mussarela, catupiry, provolone e parmesão."],
  ["Q. delícia", "Frango, milho, cheddar e mussarela."],
  ["Santista", "Frango desfiado, calabresa moída e mussarela."],
  ["Romana", "Atum, mussarela, tomate e parmesão ralado."],
  ["Sergipana", "Lombo canadense, catupiry e mussarela."],
  ["Salame com mussarela", "Salame fatiado coberto com mussarela."],
  ["Sueca", "Mussarela, catupiry, bacon e cebola."],
  ["Toscana", "Calabresa moída coberta com mussarela."],
  ["Três queijos", "Mussarela, provolone e catupiry."],
  ["Veneza", "Frango, bacon, milho verde e mussarela."],
];
export const DOCES_CASTELINHO: Array<[string, string]> = [
  ["Chocolate", "Chocolate, granulado e confeitos de chocolate."],
  ["Romeu e Julieta", "Goiabada, mussarela e leite condensado."],
  ["Banana", "Banana, leite condensado, canela e mussarela."],
  ["Nutella", "Nutella e confeitos de chocolate."],
];
export const BEBIDAS_CASTELINHO: Array<[string, number]> = [
  ["Refrigerantes em lata", 600], ["Coca-Cola 1 litro", 1200], ["Guaraná 1 litro", 1000],
  ["Skol 300 ml", 500], ["Original 300 ml", 600], ["Heineken 330 ml", 1000],
  ["Budweiser 330 ml", 1000], ["Império Ultra 275 ml", 1000], ["Cerveja zero álcool", 1000],
  ["H2O 500 ml", 700], ["Vinho Pérgola 1 litro", 3000],
];
const POLPAS = ["Abacaxi com hortelã", "Acerola", "Ameixa", "Cacau", "Cajá", "Cupuaçu", "Goiaba", "Graviola", "Mangaba", "Maracujá", "Umbu"];
const normalizar = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export function precisaAtualizarCardapioCastelinho(db: Database.Database): boolean {
  return (db.prepare("SELECT valor FROM configuracoes WHERE chave = ?").get(CHAVE) as { valor: string } | undefined)?.valor !== VERSAO_CARDAPIO_CASTELINHO;
}

/** Atualização única: preserva IDs equivalentes, fichas técnicas, saldos, vendas e usuários. */
export function aplicarCardapioCastelinho(db: Database.Database): void {
  if (!precisaAtualizarCardapioCastelinho(db)) return;
  db.transaction(() => {
    function categoria(nome: string, tipo: string, ordem: number): number {
      const antiga = (db.prepare("SELECT id, nome FROM categorias").all() as Array<{ id: number; nome: string }>).find(c => normalizar(c.nome) === normalizar(nome));
      if (antiga) {
        db.prepare("UPDATE categorias SET deleted_at = NULL, tipo = ?, ordem = ? WHERE id = ?").run(tipo, ordem, antiga.id);
        return antiga.id;
      }
      return Number(db.prepare("INSERT INTO categorias(nome,tipo,ordem) VALUES(?,?,?)").run(nome,tipo,ordem).lastInsertRowid);
    }
    const pizza = categoria("Pizzas Salgadas", "pizza_salgada", 1);
    const doce = categoria("Pizzas Doces", "pizza_doce", 2);
    const bebidas = categoria("Bebidas", "produto", 3);
    const frutas = categoria("Sucos da fruta", "produto", 4);
    const polpas = categoria("Sucos de polpa", "produto", 5);
    const categoriasAtuais = [pizza, doce, bebidas, frutas, polpas];
    db.prepare(`UPDATE categorias SET deleted_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id NOT IN (${categoriasAtuais.join(",")})`).run();
    const tamanhoIds: number[] = [];
    // Broto vira Pequena mantendo a referência dos pedidos antigos.
    db.prepare("UPDATE tamanhos SET codigo = 'pequena' WHERE codigo = 'broto' AND NOT EXISTS(SELECT 1 FROM tamanhos WHERE codigo = 'pequena')").run();
    for (const [ordem, [codigo, nome, fatias, max]] of ([
      ["pequena", "Pequena", 6, 2], ["media", "Média", 8, 2], ["grande", "Grande", 10, 3], ["unico", "Único", null, 1],
    ] as const).entries()) {
      db.prepare(`INSERT INTO tamanhos(codigo,nome,fatias,ordem,max_sabores,ativo) VALUES(?,?,?,?,?,1)
        ON CONFLICT(codigo) DO UPDATE SET nome=excluded.nome,fatias=excluded.fatias,ordem=excluded.ordem,max_sabores=excluded.max_sabores,ativo=1`).run(codigo,nome,fatias,ordem,max);
      tamanhoIds.push((db.prepare("SELECT id FROM tamanhos WHERE codigo=?").get(codigo) as {id:number}).id);
    }
    db.prepare(`UPDATE tamanhos SET ativo=0 WHERE id NOT IN (${tamanhoIds.join(",")})`).run();
    const antigosSabores = db.prepare("SELECT id, nome FROM sabores").all() as Array<{id:number;nome:string}>;
    const manterSabores: number[] = [];
    function sabor(item: [string,string,boolean?], cat: number): void {
      const [nome, descricao, especial] = item;
      const anterior = antigosSabores.find(s => normalizar(s.nome) === normalizar(nome));
      const id = anterior?.id ?? Number(db.prepare("INSERT INTO sabores(categoria_id,nome,descricao) VALUES(?,?,?)").run(cat,nome,descricao).lastInsertRowid);
      db.prepare("UPDATE sabores SET categoria_id=?,descricao=?,deleted_at=NULL,ativo=1,disponivel_hoje=1 WHERE id=?").run(cat, descricao + (especial ? " Acréscimo: R$ 20 por meia pizza (R$ 40 inteira), proporcional à fração." : ""), id);
      manterSabores.push(id);
      for (const [i, base] of [5000,5700,6500].entries()) {
        db.prepare(`INSERT INTO sabor_preco(sabor_id,tamanho_id,preco_centavos) VALUES(?,?,?)
          ON CONFLICT(sabor_id,tamanho_id) DO UPDATE SET preco_centavos=excluded.preco_centavos`).run(id,tamanhoIds[i],base+(especial?4000:0));
      }
    }
    SABORES_CASTELINHO.forEach(s => sabor(s,pizza));
    DOCES_CASTELINHO.forEach(s => sabor(s,doce));
    db.prepare(`UPDATE sabores SET deleted_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id NOT IN (${manterSabores.join(",")})`).run();
    const antigosProdutos = db.prepare("SELECT id,nome FROM produtos").all() as Array<{id:number;nome:string}>;
    const manterProdutos: number[] = [];
    function produto(nome: string, preco: number, cat: number): void {
      const antigo = antigosProdutos.find(p => normalizar(p.nome) === normalizar(nome));
      const id = antigo?.id ?? Number(db.prepare("INSERT INTO produtos(categoria_id,nome) VALUES(?,?)").run(cat,nome).lastInsertRowid);
      db.prepare("UPDATE produtos SET categoria_id=?,deleted_at=NULL,ativo=1,disponivel_hoje=1 WHERE id=?").run(cat,id);
      db.prepare(`INSERT INTO produto_preco(produto_id,tamanho_id,preco_centavos) VALUES(?,?,?)
        ON CONFLICT(produto_id,tamanho_id) DO UPDATE SET preco_centavos=excluded.preco_centavos`).run(id,tamanhoIds[3],preco);
      manterProdutos.push(id);
    }
    BEBIDAS_CASTELINHO.forEach(([nome,preco]) => produto(nome,preco,bebidas));
    for (const [nome,preco] of [["Laranja — jarra 800 ml",1200],["Laranja — copo 400 ml",700],["Morango — jarra 800 ml",1500],["Morango — copo 400 ml",1000]] as Array<[string,number]>) produto(nome,preco,frutas);
    for (const nome of POLPAS) for (const [preparo, recipiente, preco] of [
      ["com leite","copo 400 ml",800], ["com leite","jarra 800 ml",1500],
      ["com água","copo 400 ml",700], ["com água","jarra 800 ml",1400],
    ] as Array<[string,string,number]>) produto(`${nome} ${preparo} — ${recipiente}`,preco,polpas);
    db.prepare(`UPDATE produtos SET deleted_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id NOT IN (${manterProdutos.join(",")})`).run();
    // Nenhum valor de borda separado aparece nas fotos. Exige configuração explícita do administrador.
    const manterBordas: number[] = [];
    for (const nome of ["Queijo","Catupiry","Calabresa","Cheddar","Nutella"]) {
      const antiga = (db.prepare("SELECT id,nome FROM bordas").all() as Array<{id:number;nome:string}>).find(b => normalizar(b.nome)===normalizar(nome));
      const id = antiga?.id ?? Number(db.prepare("INSERT INTO bordas(nome,preco_centavos) VALUES(?,0)").run(nome).lastInsertRowid);
      db.prepare("UPDATE bordas SET preco_centavos=0,preco_definido=0,ativo=0,deleted_at=NULL WHERE id=?").run(id);
      manterBordas.push(id);
    }
    db.prepare(`UPDATE bordas SET deleted_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id NOT IN (${manterBordas.join(",")})`).run();
    db.prepare("UPDATE adicionais SET deleted_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')").run();
    db.prepare("INSERT INTO configuracoes(chave,valor) VALUES('pricing.meio_a_meio_policy','proporcional') ON CONFLICT(chave) DO UPDATE SET valor='proporcional'").run();
    // Apaga apenas clientes demonstrativos sem utilização e com nome + telefone originais.
    const nomesDemo = ["Ana Paula Ferreira","Bruno Costa Lima","Carla Souza Martins","Daniel Rodrigues","Eduarda Nascimento","Felipe Almeida","Gabriela Ribeiro","Henrique Barbosa","Isabela Carvalho","João Vitor Pereira","Larissa Gomes","Marcos Vinícius Dias","Natália Cardoso","Otávio Teixeira","Patrícia Moreira","Rafael Santos","Sabrina Azevedo","Thiago Monteiro","Vanessa Correia","William Nogueira"];
    const fonesDemo = ["11988112233","11977223344","11966334455","11955445566","11944556677","11933667788","11922778899","11911889900","11900990011","11981234567","11972345678","11963456789","11954567890","11945678901","11936789012","11927890123","11918901234","11909012345","11990123456","11980129876"];
    for (let i=0;i<nomesDemo.length;i++) db.prepare(`UPDATE clientes SET deleted_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
      WHERE nome=? AND telefone_normalizado=? AND NOT EXISTS(SELECT 1 FROM comandas WHERE cliente_id=clientes.id)
      AND NOT EXISTS(SELECT 1 FROM enderecos WHERE cliente_id=clientes.id)`).run(nomesDemo[i],fonesDemo[i]);
    sincronizarBebidasDoCardapio(db);
    db.prepare("INSERT INTO configuracoes(chave,valor) VALUES(?,?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor").run(CHAVE,VERSAO_CARDAPIO_CASTELINHO);
  })();
}
