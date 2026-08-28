import type Database from "better-sqlite3";
import { hashPin, normalizarTelefone, reaisParaCentavos, type PerfilCodigo } from "@castelinho/shared";

/**
 * Catálogo de exemplo da Pizzaria Castelinho (seção 11): 40 sabores salgados,
 * 10 doces, tamanhos, bordas, bebidas, 10 mesas e 20 clientes, com preços
 * plausíveis — para o sistema abrir já utilizável. Tudo aqui é editável
 * depois pelas telas de cadastro (Fase 9); nada disso é dado "mockado" em
 * runtime, são linhas reais gravadas no SQLite na primeira abertura do app.
 */

type Tier = "tradicional" | "especial" | "premium" | "doce";

const TIER_PRECOS_REAIS: Record<Tier, { broto: number; media: number; grande: number; familia: number }> = {
  tradicional: { broto: 28.0, media: 38.0, grande: 48.0, familia: 58.0 },
  especial: { broto: 32.0, media: 43.0, grande: 54.0, familia: 65.0 },
  premium: { broto: 38.0, media: 50.0, grande: 63.0, familia: 76.0 },
  doce: { broto: 30.0, media: 40.0, grande: 50.0, familia: 60.0 },
};

const SABORES_SALGADOS: Array<{ nome: string; tier: Tier; descricao?: string }> = [
  { nome: "Mussarela", tier: "tradicional" },
  { nome: "Calabresa", tier: "tradicional" },
  { nome: "Portuguesa", tier: "tradicional" },
  { nome: "Frango com Catupiry", tier: "tradicional" },
  { nome: "Marguerita", tier: "tradicional" },
  { nome: "Napolitana", tier: "tradicional" },
  { nome: "Quatro Queijos", tier: "especial" },
  { nome: "Bacon", tier: "tradicional" },
  { nome: "Frango com Milho", tier: "tradicional" },
  { nome: "Toscana", tier: "especial" },
  { nome: "Vegetariana", tier: "tradicional" },
  { nome: "Atum", tier: "especial" },
  { nome: "Camarão", tier: "premium" },
  { nome: "Palmito", tier: "especial" },
  { nome: "Lombo Canadense", tier: "especial" },
  { nome: "Presunto e Queijo", tier: "tradicional" },
  { nome: "Baiana", tier: "especial", descricao: "Calabresa apimentada com pimenta biquinho" },
  { nome: "Pepperoni", tier: "especial" },
  { nome: "Milho", tier: "tradicional" },
  { nome: "Brócolis com Bacon", tier: "especial" },
  { nome: "Alho e Óleo", tier: "tradicional" },
  { nome: "Rúcula com Tomate Seco", tier: "especial" },
  { nome: "Escarola com Bacon", tier: "especial" },
  { nome: "Champignon", tier: "especial" },
  { nome: "Strogonoff de Frango", tier: "premium" },
  { nome: "Carne Seca com Catupiry", tier: "premium" },
  { nome: "Costela", tier: "premium" },
  { nome: "Filé Mignon com Catupiry", tier: "premium" },
  { nome: "Calabresa Acebolada", tier: "tradicional" },
  { nome: "Frango com Cheddar", tier: "especial" },
  { nome: "Alho Frito", tier: "tradicional" },
  { nome: "Siciliana", tier: "especial" },
  { nome: "Provençal", tier: "especial" },
  { nome: "Napoli com Anchovas", tier: "premium" },
  { nome: "Quatro Estações", tier: "especial" },
  { nome: "Moda da Casa Castelinho", tier: "premium", descricao: "Receita especial da casa" },
  { nome: "Pizza do Chef", tier: "premium" },
  { nome: "Rúcula com Parmesão", tier: "especial" },
  { nome: "Berinjela Grelhada", tier: "tradicional" },
  { nome: "Abobrinha Grelhada", tier: "tradicional" },
];

const SABORES_DOCES: Array<{ nome: string; descricao?: string }> = [
  { nome: "Chocolate ao Leite" },
  { nome: "Chocolate Branco" },
  { nome: "Chocolate com Morango" },
  { nome: "Banana com Canela" },
  { nome: "Romeu e Julieta", descricao: "Goiabada com queijo" },
  { nome: "Prestígio", descricao: "Chocolate com coco" },
  { nome: "Doce de Leite" },
  { nome: "Nutella com Morango" },
  { nome: "Confete" },
  { nome: "Beijinho" },
];

const BORDAS_SEED: Array<{ nome: string; precoReais: number }> = [
  { nome: "Catupiry", precoReais: 12.0 },
  { nome: "Cheddar", precoReais: 12.0 },
  { nome: "Chocolate", precoReais: 14.0 },
  { nome: "Cream Cheese", precoReais: 13.0 },
];

const ADICIONAIS_SEED: Array<{ nome: string; precoReais: number }> = [
  { nome: "Bacon extra", precoReais: 8.0 },
  { nome: "Queijo extra", precoReais: 7.0 },
  { nome: "Catupiry extra", precoReais: 8.0 },
  { nome: "Cebola caramelizada", precoReais: 6.0 },
  { nome: "Azeitona extra", precoReais: 5.0 },
  { nome: "Orégano extra", precoReais: 2.0 },
];

const CATEGORIAS_PRODUTO_SEED: Array<{
  nome: string;
  ordem: number;
  itens: Array<{ nome: string; precoReais: number }>;
}> = [
  {
    nome: "Calzones",
    ordem: 10,
    itens: [
      { nome: "Calzone de Presunto e Queijo", precoReais: 32.0 },
      { nome: "Calzone de Calabresa", precoReais: 32.0 },
      { nome: "Calzone de Frango com Catupiry", precoReais: 36.0 },
      { nome: "Calzone Quatro Queijos", precoReais: 38.0 },
    ],
  },
  {
    nome: "Esfihas",
    ordem: 20,
    itens: [
      { nome: "Esfiha de Carne", precoReais: 7.0 },
      { nome: "Esfiha de Frango", precoReais: 7.0 },
      { nome: "Esfiha de Queijo", precoReais: 6.5 },
      { nome: "Esfiha de Calabresa", precoReais: 7.0 },
    ],
  },
  {
    nome: "Porções",
    ordem: 30,
    itens: [
      { nome: "Batata Frita", precoReais: 28.0 },
      { nome: "Polenta Frita", precoReais: 26.0 },
      { nome: "Anéis de Cebola", precoReais: 30.0 },
      { nome: "Frango a Passarinho", precoReais: 42.0 },
    ],
  },
  {
    nome: "Bebidas",
    ordem: 40,
    itens: [
      { nome: "Coca-Cola Lata 350ml", precoReais: 6.0 },
      { nome: "Coca-Cola 2L", precoReais: 14.0 },
      { nome: "Guaraná Antarctica 350ml", precoReais: 6.0 },
      { nome: "Suco de Laranja 300ml", precoReais: 8.0 },
      { nome: "Água Mineral 500ml", precoReais: 4.0 },
      { nome: "Água com Gás 500ml", precoReais: 4.5 },
      { nome: "Cerveja Long Neck", precoReais: 9.0 },
      { nome: "Refrigerante 600ml", precoReais: 9.0 },
    ],
  },
  {
    nome: "Sobremesas",
    ordem: 50,
    itens: [
      { nome: "Pudim", precoReais: 10.0 },
      { nome: "Petit Gateau", precoReais: 16.0 },
      { nome: "Sorvete 2 bolas", precoReais: 12.0 },
      { nome: "Mousse de Maracujá", precoReais: 10.0 },
    ],
  },
];

const CLIENTES_SEED: Array<{ nome: string; telefone: string }> = [
  { nome: "Ana Paula Ferreira", telefone: "(11) 98811-2233" },
  { nome: "Bruno Costa Lima", telefone: "(11) 97722-3344" },
  { nome: "Carla Souza Martins", telefone: "(11) 96633-4455" },
  { nome: "Daniel Rodrigues", telefone: "(11) 95544-5566" },
  { nome: "Eduarda Nascimento", telefone: "(11) 94455-6677" },
  { nome: "Felipe Almeida", telefone: "(11) 93366-7788" },
  { nome: "Gabriela Ribeiro", telefone: "(11) 92277-8899" },
  { nome: "Henrique Barbosa", telefone: "(11) 91188-9900" },
  { nome: "Isabela Carvalho", telefone: "(11) 90099-0011" },
  { nome: "João Vitor Pereira", telefone: "(11) 98123-4567" },
  { nome: "Larissa Gomes", telefone: "(11) 97234-5678" },
  { nome: "Marcos Vinícius Dias", telefone: "(11) 96345-6789" },
  { nome: "Natália Cardoso", telefone: "(11) 95456-7890" },
  { nome: "Otávio Teixeira", telefone: "(11) 94567-8901" },
  { nome: "Patrícia Moreira", telefone: "(11) 93678-9012" },
  { nome: "Rafael Santos", telefone: "(11) 92789-0123" },
  { nome: "Sabrina Azevedo", telefone: "(11) 91890-1234" },
  { nome: "Thiago Monteiro", telefone: "(11) 90901-2345" },
  { nome: "Vanessa Correia", telefone: "(11) 99012-3456" },
  { nome: "William Nogueira", telefone: "(11) 98012-9876" },
];

const BAIRROS_TAXA_SEED: Array<{ nome: string; taxaReais: number }> = [
  { nome: "Centro", taxaReais: 5.0 },
  { nome: "Vila Nova", taxaReais: 7.0 },
  { nome: "Jardim das Flores", taxaReais: 8.0 },
  { nome: "Bairro Alto", taxaReais: 10.0 },
  { nome: "Zona Norte", taxaReais: 12.0 },
];

const USUARIOS_SEED: Array<{ perfil: PerfilCodigo; nome: string; pin: string }> = [
  { perfil: "administrador", nome: "Admin Castelinho", pin: "1010" },
  { perfil: "gerente", nome: "Gerente Castelinho", pin: "2020" },
  { perfil: "caixa", nome: "Operador de Caixa", pin: "3030" },
  { perfil: "garcom", nome: "Garçom", pin: "4040" },
  { perfil: "cozinha", nome: "Cozinha", pin: "5050" },
  { perfil: "entregador", nome: "Entregador", pin: "6060" },
];

export function seedIfEmpty(db: Database.Database): void {
  const { count } = db.prepare("SELECT COUNT(*) AS count FROM usuarios").get() as {
    count: number;
  };
  if (count > 0) return;

  const seed = db.transaction(() => {
    seedConfiguracoes(db);
    seedPerfisEUsuarios(db);
    seedMesas(db);
    const tamanhoIds = seedTamanhos(db);
    seedCardapio(db, tamanhoIds);
    seedClientes(db);
    seedBairrosTaxa(db);
  });
  seed();
}

function seedConfiguracoes(db: Database.Database): void {
  const insert = db.prepare(
    "INSERT INTO configuracoes (chave, valor) VALUES (@chave, @valor)",
  );
  const defaults: Record<string, string> = {
    "pricing.meio_a_meio_policy": "proporcional",
    "pricing.borda_charge_mode": "por_pizza",
    "pricing.taxa_servico_percentual": "10",
    "server.port": "8420",
    "server.host": "0.0.0.0",
  };
  for (const [chave, valor] of Object.entries(defaults)) {
    insert.run({ chave, valor });
  }
}

function seedPerfisEUsuarios(db: Database.Database): void {
  const insertPerfil = db.prepare("INSERT INTO perfis (codigo, nome) VALUES (@codigo, @nome)");
  const perfilNomes: Record<PerfilCodigo, string> = {
    administrador: "Administrador",
    gerente: "Gerente",
    caixa: "Caixa",
    garcom: "Garçom",
    cozinha: "Cozinha",
    entregador: "Entregador",
  };
  const perfilIds = new Map<PerfilCodigo, number>();
  for (const [codigo, nome] of Object.entries(perfilNomes) as Array<[PerfilCodigo, string]>) {
    const info = insertPerfil.run({ codigo, nome });
    perfilIds.set(codigo, Number(info.lastInsertRowid));
  }

  const insertUsuario = db.prepare(
    "INSERT INTO usuarios (nome, perfil_id, pin_hash, pin_salt) VALUES (@nome, @perfilId, @pinHash, @pinSalt)",
  );
  for (const usuario of USUARIOS_SEED) {
    const { hash, salt } = hashPin(usuario.pin);
    insertUsuario.run({
      nome: usuario.nome,
      perfilId: perfilIds.get(usuario.perfil),
      pinHash: hash,
      pinSalt: salt,
    });
  }
}

function seedMesas(db: Database.Database): void {
  const insert = db.prepare(
    "INSERT INTO mesas (numero, nome, capacidade) VALUES (@numero, @nome, @capacidade)",
  );
  const capacidadesEspeciais: Record<number, number> = { 1: 2, 2: 2, 9: 6, 10: 8 };
  for (let numero = 1; numero <= 10; numero += 1) {
    insert.run({
      numero,
      nome: `Mesa ${numero}`,
      capacidade: capacidadesEspeciais[numero] ?? 4,
    });
  }
}

function seedTamanhos(db: Database.Database): Record<string, number> {
  const insert = db.prepare(
    "INSERT INTO tamanhos (codigo, nome, ordem, fatias) VALUES (@codigo, @nome, @ordem, @fatias)",
  );
  const tamanhos = [
    { codigo: "broto", nome: "Broto", ordem: 1, fatias: 6 },
    { codigo: "media", nome: "Média", ordem: 2, fatias: 8 },
    { codigo: "grande", nome: "Grande", ordem: 3, fatias: 8 },
    { codigo: "familia", nome: "Família", ordem: 4, fatias: 12 },
    { codigo: "unico", nome: "Único", ordem: 5, fatias: null },
  ];
  const ids: Record<string, number> = {};
  for (const tamanho of tamanhos) {
    const info = insert.run(tamanho);
    ids[tamanho.codigo] = Number(info.lastInsertRowid);
  }
  return ids;
}

function seedCardapio(db: Database.Database, tamanhoIds: Record<string, number>): void {
  const insertCategoria = db.prepare(
    "INSERT INTO categorias (nome, tipo, ordem) VALUES (@nome, @tipo, @ordem)",
  );
  const insertSabor = db.prepare(
    "INSERT INTO sabores (categoria_id, nome, descricao) VALUES (@categoriaId, @nome, @descricao)",
  );
  const insertSaborPreco = db.prepare(
    "INSERT INTO sabor_preco (sabor_id, tamanho_id, preco_centavos) VALUES (@saborId, @tamanhoId, @precoCentavos)",
  );

  const categoriaSalgadaId = Number(
    insertCategoria.run({ nome: "Pizzas Salgadas", tipo: "pizza_salgada", ordem: 1 })
      .lastInsertRowid,
  );
  const categoriaDoceId = Number(
    insertCategoria.run({ nome: "Pizzas Doces", tipo: "pizza_doce", ordem: 2 }).lastInsertRowid,
  );

  const pizzaTamanhos: Array<"broto" | "media" | "grande" | "familia"> = [
    "broto",
    "media",
    "grande",
    "familia",
  ];

  for (const sabor of SABORES_SALGADOS) {
    inserirSaborComPreco(categoriaSalgadaId, sabor.nome, sabor.descricao, sabor.tier);
  }
  for (const sabor of SABORES_DOCES) {
    inserirSaborComPreco(categoriaDoceId, sabor.nome, sabor.descricao, "doce");
  }

  function inserirSaborComPreco(
    categoriaId: number,
    nome: string,
    descricao: string | undefined,
    tier: Tier,
  ): void {
    const saborId = Number(
      insertSabor.run({ categoriaId, nome, descricao: descricao ?? null }).lastInsertRowid,
    );
    const precos = TIER_PRECOS_REAIS[tier];
    for (const tamanhoCodigo of pizzaTamanhos) {
      insertSaborPreco.run({
        saborId,
        tamanhoId: tamanhoIds[tamanhoCodigo],
        precoCentavos: reaisParaCentavos(precos[tamanhoCodigo]),
      });
    }
  }

  const insertBorda = db.prepare(
    "INSERT INTO bordas (nome, preco_centavos) VALUES (@nome, @precoCentavos)",
  );
  for (const borda of BORDAS_SEED) {
    insertBorda.run({ nome: borda.nome, precoCentavos: reaisParaCentavos(borda.precoReais) });
  }

  const insertAdicional = db.prepare(
    "INSERT INTO adicionais (nome, preco_centavos) VALUES (@nome, @precoCentavos)",
  );
  for (const adicional of ADICIONAIS_SEED) {
    insertAdicional.run({
      nome: adicional.nome,
      precoCentavos: reaisParaCentavos(adicional.precoReais),
    });
  }

  const insertProduto = db.prepare(
    "INSERT INTO produtos (categoria_id, nome) VALUES (@categoriaId, @nome)",
  );
  const insertProdutoPreco = db.prepare(
    "INSERT INTO produto_preco (produto_id, tamanho_id, preco_centavos) VALUES (@produtoId, @tamanhoId, @precoCentavos)",
  );
  for (const categoria of CATEGORIAS_PRODUTO_SEED) {
    const categoriaId = Number(
      insertCategoria.run({ nome: categoria.nome, tipo: "produto", ordem: 100 + categoria.ordem })
        .lastInsertRowid,
    );
    for (const item of categoria.itens) {
      const produtoId = Number(
        insertProduto.run({ categoriaId, nome: item.nome }).lastInsertRowid,
      );
      insertProdutoPreco.run({
        produtoId,
        tamanhoId: tamanhoIds.unico,
        precoCentavos: reaisParaCentavos(item.precoReais),
      });
    }
  }
}

function seedClientes(db: Database.Database): void {
  const insert = db.prepare(
    "INSERT INTO clientes (nome, telefone, telefone_normalizado) VALUES (@nome, @telefone, @telefoneNormalizado)",
  );
  for (const cliente of CLIENTES_SEED) {
    insert.run({
      nome: cliente.nome,
      telefone: cliente.telefone,
      telefoneNormalizado: normalizarTelefone(cliente.telefone),
    });
  }
}

function seedBairrosTaxa(db: Database.Database): void {
  const insert = db.prepare("INSERT INTO bairros_taxa (nome, taxa_centavos) VALUES (@nome, @taxaCentavos)");
  for (const bairro of BAIRROS_TAXA_SEED) {
    insert.run({ nome: bairro.nome, taxaCentavos: reaisParaCentavos(bairro.taxaReais) });
  }
}
