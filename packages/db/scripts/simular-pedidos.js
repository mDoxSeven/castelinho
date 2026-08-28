#!/usr/bin/env node
"use strict";

/**
 * Script de simulação (seção 11): gera pedidos históricos pra base de dados
 * já vir "viva" no primeiro uso — sem isso, ranking, curva ABC, mapa de
 * calor, previsão de demanda etc. abririam vazios até o operador vender
 * de verdade por semanas. Roda direto no banco via `@castelinho/db`, sem
 * passar pela UI.
 *
 * Só `pagamentos.created_at`, `comandas.aberta_em` e o par
 * `comanda_itens.created_at` / evento "pronto" precisam ficar espalhados no
 * passado — são os únicos campos que os relatórios usam pra filtrar por
 * data (fechamento do dia, mapa de calor, tempo de preparo, previsão de
 * demanda). Ranking, curva ABC, combos/upsell e cancelamentos/descontos são
 * agregados "desde sempre", então já enxergam os pedidos simulados sem
 * precisar de nenhum ajuste de data.
 *
 * Uso:
 *   cross-env ELECTRON_RUN_AS_NODE=1 electron scripts/simular-pedidos.js [--n=300] [--db=CAMINHO]
 *
 * Precisa rodar com o Electron-como-Node (mesmo ABI do better-sqlite3
 * compilado) — nunca com o Node do sistema direto, mesma regra dos testes
 * deste pacote.
 */

const path = require("node:path");
const {
  openDatabase,
  buscarCardapio,
  abrirCaixa,
  fecharCaixa,
  abrirComanda,
  adicionarItemPizza,
  adicionarItemProduto,
  atualizarStatusItem,
  cancelarItem,
  fecharComanda,
  buscarComandaComItens,
  calcularValorEsperadoCaixa,
  buscarConfiguracoesPrecificacao,
} = require("@castelinho/db");
const { calcularTotalComDescontoETaxa } = require("@castelinho/core");

function lerArgumento(nome, padrao) {
  const prefixo = `--${nome}=`;
  const achado = process.argv.find((a) => a.startsWith(prefixo));
  return achado ? achado.slice(prefixo.length) : padrao;
}

function caminhoBancoPadrao() {
  const doArgumento = lerArgumento("db", null);
  if (doArgumento) return doArgumento;
  if (process.env.APPDATA) return path.join(process.env.APPDATA, "Castelinho PDV", "castelinho.db");
  return path.join(process.cwd(), "castelinho.db");
}

function aleatorioEntre(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function escolher(lista) {
  return lista[aleatorioEntre(0, lista.length - 1)];
}

/** `pares` é uma lista de [valor, peso] — sorteia respeitando o peso relativo. */
function escolherComPeso(pares) {
  const total = pares.reduce((soma, [, peso]) => soma + peso, 0);
  let r = Math.random() * total;
  for (const [valor, peso] of pares) {
    if (r < peso) return valor;
    r -= peso;
  }
  return pares[pares.length - 1][0];
}

const HORAS_COM_PESO = [
  [11, 3], [12, 8], [13, 9], [14, 4],
  [15, 2], [16, 2], [17, 3],
  [18, 5], [19, 8], [20, 9], [21, 8], [22, 5], [23, 2],
];

const TAMANHOS_COM_PESO = { broto: 3, media: 5, grande: 4, familia: 2 };
const FORMAS_COM_PESO = [
  ["dinheiro", 25], ["credito", 30], ["debito", 22], ["pix", 18], ["vale_refeicao", 4], ["fiado", 1],
];
const TIPOS_COM_PESO = [["mesa", 5], ["balcao", 3], ["retirada", 2]];

function isoEm(diasAtras, hora, minuto) {
  const data = new Date();
  data.setDate(data.getDate() - diasAtras);
  data.setHours(hora, minuto, aleatorioEntre(0, 59), 0);
  return data.toISOString();
}

function somarMinutos(iso, minutos) {
  return new Date(new Date(iso).getTime() + minutos * 60_000).toISOString();
}

/**
 * Só estes campos precisam refletir uma data no passado (ver comentário do
 * topo). `itemIds` já vem sem os itens cancelados — cancelamento também
 * empurra o evento pro mesmo instante do fechamento, só por consistência.
 */
function backdatarComanda(db, comandaId, itemIds, abertaEm, prontoEm, fechadaEm) {
  db.prepare("UPDATE comandas SET aberta_em=@abertaEm, fechada_em=@fechadaEm, created_at=@abertaEm, updated_at=@fechadaEm WHERE id=@comandaId").run({
    abertaEm, fechadaEm, comandaId,
  });
  db.prepare("UPDATE comanda_itens SET created_at=@abertaEm, updated_at=@prontoEm WHERE comanda_id=@comandaId").run({
    abertaEm, prontoEm, comandaId,
  });
  db.prepare("UPDATE pagamentos SET created_at=@fechadaEm WHERE comanda_id=@comandaId").run({ fechadaEm, comandaId });
  db.prepare(
    "UPDATE eventos SET created_at=@abertaEm WHERE tipo='item.lancado' AND CAST(json_extract(payload,'$.comandaId') AS INTEGER)=@comandaId",
  ).run({ abertaEm, comandaId });

  if (itemIds.length === 0) return;
  const placeholders = itemIds.map((_, i) => `@id${i}`).join(",");
  const paramsIds = Object.fromEntries(itemIds.map((id, i) => [`id${i}`, id]));

  db.prepare(
    `UPDATE eventos SET created_at=@quando WHERE tipo='item.status_mudou' AND json_extract(payload,'$.status')='pronto'
     AND CAST(json_extract(payload,'$.itemId') AS INTEGER) IN (${placeholders})`,
  ).run({ quando: prontoEm, ...paramsIds });
  db.prepare(
    `UPDATE eventos SET created_at=@quando WHERE tipo='item.status_mudou' AND json_extract(payload,'$.status')='entregue'
     AND CAST(json_extract(payload,'$.itemId') AS INTEGER) IN (${placeholders})`,
  ).run({ quando: fechadaEm, ...paramsIds });
  db.prepare(
    `UPDATE eventos SET created_at=@quando WHERE tipo='item.cancelado'
     AND CAST(json_extract(payload,'$.itemId') AS INTEGER) IN (${placeholders})`,
  ).run({ quando: fechadaEm, ...paramsIds });
}

function simularUmPedido(db, contexto) {
  const { sabores, saboresDoces, produtos, bordas, adicionais, tamanhosPizza, mesas, usuarios, precificacao, caixaSessaoId } = contexto;

  const diasAtras = aleatorioEntre(1, 60);
  const hora = escolherComPeso(HORAS_COM_PESO);
  const minuto = aleatorioEntre(0, 59);
  const abertaEm = isoEm(diasAtras, hora, minuto);

  const usuario = escolher(usuarios);
  const tipo = escolherComPeso(TIPOS_COM_PESO);
  const comanda = abrirComanda(db, {
    tipo,
    mesaId: tipo === "mesa" ? escolher(mesas).id : undefined,
    usuarioAberturaId: usuario.id,
  });

  const numItens = aleatorioEntre(1, 3);
  const itensAtivos = [];
  for (let i = 0; i < numItens; i++) {
    const ehPizza = Math.random() < 0.65;
    let item;
    if (ehPizza) {
      const tamanhoId = escolherComPeso(tamanhosPizza.map((t) => [t.id, TAMANHOS_COM_PESO[t.codigo] ?? 1]));
      const poolSabores = Math.random() < 0.85 ? sabores : saboresDoces;
      const s1 = escolher(poolSabores);
      const outros = poolSabores.filter((s) => s.id !== s1.id);
      const meioAMeio = Math.random() < 0.3 && outros.length > 0;
      const saborIds = meioAMeio ? [s1.id, escolher(outros).id] : [s1.id];
      const bordaId = Math.random() < 0.25 ? escolher(bordas).id : undefined;
      const adicionalIds = Math.random() < 0.2 ? [escolher(adicionais).id] : undefined;
      item = adicionarItemPizza(db, { comandaId: comanda.id, tamanhoId, saborIds, bordaId, adicionalIds, criadoPorUsuarioId: usuario.id });
    } else {
      const produto = escolher(produtos);
      if (!produto || produto.precos.length === 0) continue;
      const tamanhoId = escolher(produto.precos).tamanhoId;
      const quantidade = Math.random() < 0.2 ? 2 : 1;
      const adicionalIds = Math.random() < 0.15 ? [escolher(adicionais).id] : undefined;
      item = adicionarItemProduto(db, { comandaId: comanda.id, produtoId: produto.id, tamanhoId, quantidade, adicionalIds, criadoPorUsuarioId: usuario.id });
    }

    const cancelarEsse = numItens > 1 && Math.random() < 0.07;
    if (cancelarEsse) {
      cancelarItem(db, item.id, escolher(["cliente desistiu", "pedido errado", "item em falta"]), usuario.id);
      continue;
    }

    atualizarStatusItem(db, item.id, "em_preparo", usuario.id);
    atualizarStatusItem(db, item.id, "pronto", usuario.id);
    atualizarStatusItem(db, item.id, "entregue", usuario.id);
    itensAtivos.push(item.id);
  }

  if (itensAtivos.length === 0) return null;

  const comandaComItens = buscarComandaComItens(db, comanda.id);
  const aplicarDesconto = Math.random() < 0.1;
  const desconto = aplicarDesconto
    ? { tipo: "percentual", valor: aleatorioEntre(5, 15), motivo: "Cliente frequente" }
    : undefined;
  const taxaServicoAceita = Math.random() < 0.55;
  const { totalDevidoCentavos } = calcularTotalComDescontoETaxa(comandaComItens.totalCentavos, {
    desconto,
    taxaServicoAceita,
    taxaServicoPercentual: precificacao.taxaServicoPercentual,
  });

  fecharComanda(
    db,
    { comandaId: comanda.id, pagamentos: [{ forma: escolherComPeso(FORMAS_COM_PESO), valorCentavos: totalDevidoCentavos }], taxaServicoAceita, desconto },
    usuario.id,
  );

  const prontoEm = somarMinutos(abertaEm, aleatorioEntre(8, 30));
  const fechadaEm = somarMinutos(prontoEm, aleatorioEntre(2, 20));
  backdatarComanda(db, comanda.id, itensAtivos, abertaEm, prontoEm, fechadaEm);
  return comanda.id;
}

function main() {
  const numPedidos = Number(lerArgumento("n", "300"));
  const caminhoBanco = caminhoBancoPadrao();
  console.log(`Simulando ${numPedidos} pedidos históricos em ${caminhoBanco}...`);

  const db = openDatabase(caminhoBanco);
  try {
    const cardapio = buscarCardapio(db);
    const sabores = cardapio.categorias.filter((c) => c.tipo === "pizza_salgada").flatMap((c) => c.sabores);
    const saboresDoces = cardapio.categorias.filter((c) => c.tipo === "pizza_doce").flatMap((c) => c.sabores);
    const produtos = cardapio.categorias.filter((c) => c.tipo === "produto").flatMap((c) => c.produtos);
    const mesas = db.prepare("SELECT id FROM mesas").all();
    const usuarios = db
      .prepare("SELECT u.id, u.nome FROM usuarios u JOIN perfis p ON p.id = u.perfil_id WHERE p.codigo IN ('administrador','caixa','garcom') AND u.ativo = 1")
      .all();
    const precificacao = buscarConfiguracoesPrecificacao(db);

    if (sabores.length === 0 || produtos.length === 0 || mesas.length === 0 || usuarios.length === 0) {
      throw new Error("Cardápio/mesas/usuários vazios — abra o app uma vez (ou rode sem --db) pra semear os dados antes de simular.");
    }

    const caixa = abrirCaixa(db, 10_000, usuarios[0].id);
    const contexto = { sabores, saboresDoces, produtos, bordas: cardapio.bordas, adicionais: cardapio.adicionais, tamanhosPizza: cardapio.tamanhos.filter((t) => t.codigo !== "unico"), mesas, usuarios, precificacao, caixaSessaoId: caixa.id };

    let gerados = 0;
    for (let i = 0; i < numPedidos; i++) {
      try {
        if (simularUmPedido(db, contexto) != null) gerados++;
      } catch (err) {
        console.warn(`Pedido ${i + 1} falhou, pulando: ${err.message}`);
      }
    }

    const valorEsperado = calcularValorEsperadoCaixa(db, caixa.id);
    fecharCaixa(db, caixa.id, valorEsperado, usuarios[0].id);
    // A sessão de caixa em si não é lida por nenhum relatório histórico — só o pagamento/comanda importa —
    // então não precisa backdatar `caixa_sessoes`, fica com a data de hoje mesmo (sessão "de teste").

    console.log(`Pronto: ${gerados} pedidos gerados (de ${numPedidos} tentados), espalhados nos últimos 60 dias.`);
  } finally {
    db.close();
  }
}

main();
