import type Database from "better-sqlite3";
import {
  calcularPrecoAdicionais,
  calcularPrecoItemPizza,
  calcularTotalComDescontoETaxa,
  calcularTotalComanda,
  calcularTroco,
  classificarPorte,
  estaComandaEsquecida,
  estaItemProntoParado,
  estimarTemposDePreparo,
  existeItemDuplicadoRecente,
  fracaoIgualPorSabor,
  minutosDesde,
  podeCancelarItem,
  sugerirFornadas,
  validarSomaPagamentos,
  type ItemParaCompararDuplicidade,
  type PizzaEmFila,
} from "@castelinho/core";
import type {
  AlertaComandaEsquecida,
  AlertaImpressaoFalhou,
  AlertaItemProntoParado,
  AlertasOperacionais,
  Comanda,
  ComandaComItens,
  ComandaItem,
  ComandaPronta,
  ComandaTipo,
  FecharComandaInput,
  FechamentoComandaResultado,
  FormaPagamento,
  ItemKds,
  ItemStatus,
  NovoItemPizzaInput,
  NovoItemProdutoInput,
  Pagamento,
  VerificarPedidoDuplicadoInput,
} from "@castelinho/shared";
import { buscarCaixaAberta } from "./caixa";
import { buscarConfiguracoesPrecificacao } from "./configuracoes";
import { registrarAuditoria, registrarEvento } from "./eventos";
import { listarImpressoesCozinhaFalhas } from "./filaImpressao";
import { listarAnomaliasOperacionais } from "./anomalia";
import { baixarEstoquePorItem, estornarEstoquePorItem, listarAlertasEstoque } from "./estoque";

interface ComandaRow {
  nota_entrega_json: string | null;
  pagamento_previsto: FormaPagamento | null;
  etapa_entrega: import("@castelinho/shared").EtapaEntrega;
  bebida_promocional: "guarana" | "coca" | "sem" | null;
  id: number;
  tipo: ComandaTipo;
  mesa_id: number | null;
  cliente_id: number | null;
  endereco_id: number | null;
  taxa_entrega_centavos: number | null;
  status: "aberta" | "fechada";
  observacoes: string | null;
  aberta_em: string;
  fechada_em: string | null;
}

function mapComanda(row: ComandaRow): Comanda {
  return {
    dadosEntregaNota: row.nota_entrega_json ? JSON.parse(row.nota_entrega_json) : null,
    pagamentoPrevisto: row.pagamento_previsto,
    etapaEntrega: row.etapa_entrega,
    bebidaPromocional: row.bebida_promocional,
    id: row.id,
    tipo: row.tipo,
    mesaId: row.mesa_id,
    clienteId: row.cliente_id,
    enderecoId: row.endereco_id,
    taxaEntregaCentavos: row.taxa_entrega_centavos,
    status: row.status,
    observacoes: row.observacoes,
    abertaEm: row.aberta_em,
    fechadaEm: row.fechada_em,
  };
}

export interface AbrirComandaInput {
  tipo: ComandaTipo;
  mesaId?: number;
  clienteId?: number;
  enderecoId?: number;
  usuarioAberturaId: number;
  observacoes?: string;
}

interface EnderecoParaTaxaRow {
  cliente_id: number;
  taxa_centavos: number | null;
}

function exigirComandaAberta(db: Database.Database, id: number): Comanda {
  const comanda = buscarComandaPorId(db, id);
  if (!comanda || comanda.status !== "aberta") throw new Error("O pedido não está aberto.");
  return comanda;
}

/** Uma unidade por pizza ativa. Cada bebida tem sua própria baixa de estoque. */
function sincronizarBebidaPromocional(db: Database.Database, comandaId: number, usuarioId: number, exigirDisponivel = false): void {
  const comanda = buscarComandaComItens(db, comandaId);
  if (comanda.status !== "aberta" || !["delivery", "retirada"].includes(comanda.tipo)) return;
  const ativos = comanda.itens.filter((item) => !item.canceladoEm);
  const brindes = ativos.filter((item) => item.bebidaPromocional);
  const pizzas = ativos.filter((item) => item.tipo === "pizza").reduce((total, item) => total + item.quantidade, 0);
  const escolha = pizzas > 0 && comanda.bebidaPromocional !== "sem" ? comanda.bebidaPromocional : null;
  const desejados = escolha ? pizzas : 0;
  const iguais = brindes.filter((item) => item.bebidaPromocional === escolha);
  const quantidadeAtual = iguais.reduce((total, item) => total + item.quantidade, 0);
  if (brindes.length === iguais.length && quantidadeAtual === desejados) return;
  if (!escolha) {
    for (const item of brindes) cancelarItem(db, item.id, "Cortesia retirada: pedido sem pizzas ou brinde recusado.", usuarioId, false);
    return;
  }
  // Preserve os brindes já lançados, retirando primeiro os mais recentes ainda não entregues.
  if (brindes.length === iguais.length && quantidadeAtual > desejados) {
    const removiveis = iguais.filter((item) => item.status !== "entregue").reverse();
    let excesso = quantidadeAtual - desejados;
    for (const item of removiveis) {
      if (excesso <= 0) break;
      cancelarItem(db, item.id, "Cortesia retirada: pizza cancelada.", usuarioId, false);
      excesso -= item.quantidade;
    }
    if (excesso > 0) throw new Error("Não é possível retirar uma bebida promocional já entregue.");
    return;
  }
  const opcoes = db.prepare(`SELECT p.id, p.nome, pp.tamanho_id FROM produtos p JOIN produto_preco pp ON pp.produto_id=p.id
    JOIN tamanhos t ON t.id=pp.tamanho_id WHERE p.ativo=1 AND p.disponivel_hoje=1 AND p.deleted_at IS NULL AND t.ativo=1`).all() as Array<{id:number;nome:string;tamanho_id:number}>;
  const produto = opcoes.find((item) => {
    const nome = item.nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
    return (escolha === "guarana" ? /^guarana 1\s*(litro|l)$/ : /^coca[- ]?cola 1\s*(litro|l)$/).test(nome);
  });
  if (!produto) { if (exigirDisponivel) throw new Error("Bebida de 1 litro indisponível no cardápio. Confira o cadastro ou escolha sem brinde."); return; }
  for (const item of brindes) {
    if (item.bebidaPromocional !== escolha) cancelarItem(db, item.id, "Troca da bebida promocional.", usuarioId, false);
  }
  const preco = escolha === "coca" ? 300 : 0;
  for (let i = quantidadeAtual; i < desejados; i++) {
    const info = db.prepare(`INSERT INTO comanda_itens (comanda_id,tipo,produto_id,tamanho_id,quantidade,preco_unitario_centavos,criado_por_usuario_id,bebida_promocional)
    VALUES (?,'produto',?,?,1,?,?,?)`).run(comandaId, produto.id, produto.tamanho_id, preco, usuarioId, escolha);
    const itemId = Number(info.lastInsertRowid);
    inserirAdicionaisEObservacoes(db, itemId, [], [escolha === "coca" ? "Troca do Guaraná cortesia por Coca-Cola 1 L: + R$ 3,00" : "Guaraná 1 L cortesia"]);
    baixarEstoquePorItem(db, itemId, usuarioId);
    registrarEvento(db, "item.lancado", { itemId, comandaId, bebidaPromocional: escolha, precoCentavos: preco }, usuarioId);
  }
}

export function definirBebidaPromocional(db: Database.Database, comandaId: number, escolha: "guarana" | "coca" | "sem", usuarioId: number): ComandaComItens {
  if (!["guarana", "coca", "sem"].includes(escolha)) throw new Error("Escolha uma bebida promocional válida.");
  return db.transaction(() => {
    const comanda = exigirComandaAberta(db, comandaId);
    if (!["delivery", "retirada"].includes(comanda.tipo)) throw new Error("A cortesia é exclusiva de entrega e retirada.");
    db.prepare("UPDATE comandas SET bebida_promocional=? WHERE id=?").run(escolha, comandaId);
    sincronizarBebidaPromocional(db, comandaId, usuarioId, true);
    registrarAuditoria(db, { usuarioId, acao: "bebida_promocional", entidade: "comanda", entidadeId: comandaId, detalhes: { anterior: comanda.bebidaPromocional, escolha } });
    return buscarComandaComItens(db, comandaId);
  })();
}

/**
 * Abre uma comanda nova. Para mesa, marca a mesa como ocupada. Para delivery
 * com endereço, a taxa do bairro é congelada aqui — se o valor do bairro
 * mudar depois, pedidos já abertos não podem mudar de preço (seção 5.5).
 */
export function abrirComanda(db: Database.Database, input: AbrirComandaInput): Comanda {
  if (input.tipo === "mesa" && input.mesaId == null) {
    throw new Error("Comanda de mesa precisa informar qual mesa.");
  }

  let taxaEntregaCentavos: number | null = null;
  if (input.enderecoId != null) {
    const endereco = db
      .prepare<[number], EnderecoParaTaxaRow>(
        `SELECT e.cliente_id, bt.taxa_centavos
         FROM enderecos e
         LEFT JOIN bairros_taxa bt ON bt.id = e.bairro_taxa_id
         WHERE e.id = ? AND e.deleted_at IS NULL`,
      )
      .get(input.enderecoId);
    if (!endereco) throw new Error("Endereço não encontrado.");
    if (input.clienteId != null && endereco.cliente_id !== input.clienteId) {
      throw new Error("Endereço não pertence ao cliente informado.");
    }
    taxaEntregaCentavos = endereco.taxa_centavos ?? 0;
  }

  const abrir = db.transaction((): number => {
    const info = db
      .prepare(
        `INSERT INTO comandas (tipo, mesa_id, cliente_id, endereco_id, taxa_entrega_centavos, usuario_abertura_id, observacoes, bebida_promocional)
         VALUES (@tipo, @mesaId, @clienteId, @enderecoId, @taxaEntregaCentavos, @usuarioAberturaId, @observacoes, @bebidaPromocional)`,
      )
      .run({
        tipo: input.tipo,
        mesaId: input.mesaId ?? null,
        clienteId: input.clienteId ?? null,
        enderecoId: input.enderecoId ?? null,
        taxaEntregaCentavos,
        usuarioAberturaId: input.usuarioAberturaId,
        observacoes: input.observacoes ?? null,
        bebidaPromocional: input.tipo === "delivery" || input.tipo === "retirada" ? "guarana" : null,
      });
    const comandaId = Number(info.lastInsertRowid);

    if (input.tipo === "mesa" && input.mesaId != null) {
      db.prepare(
        "UPDATE mesas SET status = 'ocupada', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
      ).run(input.mesaId);
    }

    registrarEvento(
      db,
      "comanda.aberta",
      { comandaId, tipo: input.tipo, mesaId: input.mesaId ?? null, taxaEntregaCentavos },
      input.usuarioAberturaId,
    );

    return comandaId;
  });

  return buscarComandaPorId(db, abrir())!;
}

export function buscarComandaPorId(db: Database.Database, comandaId: number): Comanda | null {
  const row = db
    .prepare<[number], ComandaRow>("SELECT * FROM comandas WHERE id = ? AND deleted_at IS NULL")
    .get(comandaId);
  return row ? mapComanda(row) : null;
}

export function buscarComandaAbertaPorMesa(db: Database.Database, mesaId: number): Comanda | null {
  const row = db
    .prepare<[number], ComandaRow>(
      `SELECT * FROM comandas WHERE mesa_id = ? AND status = 'aberta' AND deleted_at IS NULL ORDER BY id DESC LIMIT 1`,
    )
    .get(mesaId);
  return row ? mapComanda(row) : null;
}

export function listarComandasAbertas(db: Database.Database): Comanda[] {
  const rows = db
    .prepare<[], ComandaRow>(
      `SELECT * FROM comandas WHERE status = 'aberta' AND deleted_at IS NULL ORDER BY aberta_em ASC`,
    )
    .all();
  return rows.map(mapComanda);
}

/** Exclusão lógica: não registra recebimento nem apaga os itens/auditoria. */
export function cancelarComanda(db: Database.Database, comandaId: number, motivo: string, usuarioId: number): void {
  if (!motivo.trim()) throw new Error("Informe o motivo do cancelamento do pedido.");
  db.transaction(() => {
    const comanda = buscarComandaComItens(db, comandaId);
    if (comanda.status !== "aberta") throw new Error("Somente pedidos em aberto podem ser excluídos.");
    if (listarPagamentosPorComanda(db, comandaId).length) throw new Error("O pedido possui pagamentos. Faça o estorno antes de cancelar.");
    const ativos = comanda.itens.filter((item) => !item.canceladoEm);
    if (ativos.some((item) => item.status === "entregue")) throw new Error("Há itens já entregues. Receba o pagamento para fechar este pedido.");
    for (const item of ativos) cancelarItem(db, item.id, motivo, usuarioId, false);
    db.prepare("UPDATE comandas SET status='fechada', fechada_em=strftime('%Y-%m-%dT%H:%M:%fZ','now'), deleted_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").run(comandaId);
    db.prepare("UPDATE fila_impressao SET status='falhou', ultimo_erro='Pedido excluído: impressão cancelada.', updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE comanda_id=? AND status IN ('pendente','falhou')").run(comandaId);
    if (comanda.mesaId != null && !buscarComandaAbertaPorMesa(db, comanda.mesaId)) {
      db.prepare("UPDATE mesas SET status='livre', updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").run(comanda.mesaId);
    }
    registrarAuditoria(db, { usuarioId, acao: "cancelar_comanda", entidade: "comanda", entidadeId: comandaId, detalhes: { motivo: motivo.trim(), itens: ativos.map((item) => item.id) } });
    registrarEvento(db, "comanda.cancelada", { comandaId, motivo: motivo.trim() }, usuarioId);
  })();
}

/** Conta ocorrências repetidas (ex.: "queijo extra" escolhido 2x vira quantidade 2). */
function agruparContagem(ids: number[]): Array<{ id: number; quantidade: number }> {
  const contagem = new Map<number, number>();
  for (const id of ids) contagem.set(id, (contagem.get(id) ?? 0) + 1);
  return [...contagem.entries()].map(([id, quantidade]) => ({ id, quantidade }));
}

interface AdicionalInfo {
  adicionalId: number;
  nome: string;
  precoCentavos: number;
  quantidade: number;
}

function buscarAdicionaisInfo(db: Database.Database, adicionalIds: number[]): AdicionalInfo[] {
  return agruparContagem(adicionalIds).map(({ id, quantidade }) => {
    const row = db
      .prepare<[number], { nome: string; preco_centavos: number }>(
        "SELECT nome, preco_centavos FROM adicionais WHERE id = ? AND ativo = 1 AND deleted_at IS NULL",
      )
      .get(id);
    if (!row) throw new Error(`Adicional ${id} não encontrado.`);
    return { adicionalId: id, nome: row.nome, precoCentavos: row.preco_centavos, quantidade };
  });
}

function inserirAdicionaisEObservacoes(
  db: Database.Database,
  itemId: number,
  adicionais: AdicionalInfo[],
  observacoes: string[],
): void {
  const insertAdicional = db.prepare(
    "INSERT INTO item_adicionais (comanda_item_id, adicional_id, quantidade) VALUES (?, ?, ?)",
  );
  for (const adicional of adicionais) {
    insertAdicional.run(itemId, adicional.adicionalId, adicional.quantidade);
  }

  const insertObservacao = db.prepare("INSERT INTO item_observacoes (comanda_item_id, texto) VALUES (?, ?)");
  for (const texto of observacoes) {
    if (texto.trim().length > 0) insertObservacao.run(itemId, texto.trim());
  }
}

export interface ItemPizzaCalculavel {
  tamanhoId: number;
  saborIds: number[];
  bordaId?: number;
  adicionalIds?: number[];
}

interface ItemPizzaCalculado {
  precoCentavos: number;
  sabores: Array<{ saborId: number; nome: string; precoCentavos: number }>;
  bordaNome: string | null;
  adicionaisInfo: AdicionalInfo[];
}

/**
 * Busca preços/nomes e calcula o preço final de uma pizza — usado tanto pra
 * lançar de verdade (`adicionarItemPizza`) quanto pra dar um preview de preço
 * sem gravar nada (pedido sugerido pelo cliente, seção "QR de mesa"). Único
 * lugar com essa conta, pra nunca divergir entre os dois caminhos.
 */
function calcularItemPizza(db: Database.Database, input: ItemPizzaCalculavel): ItemPizzaCalculado {
  const tamanho = db.prepare("SELECT nome, ativo, max_sabores, codigo FROM tamanhos WHERE id=?").get(input.tamanhoId) as { nome: string; ativo: number; max_sabores: number; codigo: string } | undefined;
  if (!tamanho || !tamanho.ativo || tamanho.codigo === "unico") throw new Error("Tamanho de pizza indisponível.");
  if (input.saborIds.length < 1 || input.saborIds.length > tamanho.max_sabores) throw new Error(`A pizza ${tamanho.nome} permite até ${tamanho.max_sabores} sabores.`);
  if (new Set(input.saborIds).size !== input.saborIds.length) throw new Error("Escolha cada sabor apenas uma vez.");
  const config = buscarConfiguracoesPrecificacao(db);

  const saborRows = db
    .prepare<
      number[],
      { sabor_id: number; nome: string; preco_centavos: number; disponivel: number }
    >(
      `SELECT s.id AS sabor_id, s.nome, sp.preco_centavos, (s.ativo AND s.disponivel_hoje) AS disponivel
       FROM sabores s
       JOIN sabor_preco sp ON sp.sabor_id = s.id AND sp.tamanho_id = ?
       WHERE s.id IN (${input.saborIds.map(() => "?").join(",")}) AND s.deleted_at IS NULL`,
    )
    .all(input.tamanhoId, ...input.saborIds);

  const sabores = input.saborIds.map((saborId) => {
    const row = saborRows.find((r) => r.sabor_id === saborId);
    if (!row) throw new Error(`Sabor ${saborId} não tem preço cadastrado para o tamanho escolhido.`);
    if (!row.disponivel) throw new Error(`${row.nome} está indisponível.`);
    return { saborId, nome: row.nome, precoCentavos: row.preco_centavos };
  });

  let bordaPrecoCentavos: number | undefined;
  let bordaNome: string | null = null;
  if (input.bordaId != null) {
    const bordaRow = db
      .prepare<[number], { nome: string; preco_centavos: number }>(
        "SELECT nome, preco_centavos FROM bordas WHERE id = ? AND ativo = 1 AND preco_definido = 1 AND deleted_at IS NULL",
      )
      .get(input.bordaId);
    if (!bordaRow) throw new Error("Borda não encontrada.");
    bordaPrecoCentavos = bordaRow.preco_centavos;
    bordaNome = bordaRow.nome;
  }

  const adicionaisInfo = buscarAdicionaisInfo(db, input.adicionalIds ?? []);

  const precoCentavos = calcularPrecoItemPizza({
    sabores: sabores.map((s) => ({ saborId: s.saborId, precoCentavos: s.precoCentavos })),
    politicaMeioAMeio: config.politicaMeioAMeio,
    bordaPrecoCentavos,
    bordaModo: config.bordaChargeMode,
    adicionais: adicionaisInfo.map((a) => ({ precoCentavos: a.precoCentavos, quantidade: a.quantidade })),
  });

  return { precoCentavos, sabores, bordaNome, adicionaisInfo };
}

/** Preço de uma pizza sem lançar nada — pedido sugerido pelo cliente antes de o caixa aceitar. */
export function calcularPrecoPreviewPizza(db: Database.Database, input: ItemPizzaCalculavel): number {
  return calcularItemPizza(db, input).precoCentavos;
}

export interface AdicionarItemPizzaInput extends NovoItemPizzaInput {
  criadoPorUsuarioId: number;
}

/** Lança uma pizza (1 a 4 sabores) na comanda, com preço calculado por `packages/core`. */
export function adicionarItemPizza(db: Database.Database, input: AdicionarItemPizzaInput): ComandaItem {
  exigirComandaAberta(db, input.comandaId);
  const { precoCentavos, sabores, bordaNome, adicionaisInfo } = calcularItemPizza(db, input);

  const inserir = db.transaction((): number => {
    const itemInfo = db
      .prepare(
        `INSERT INTO comanda_itens
           (comanda_id, tipo, tamanho_id, borda_id, quantidade, preco_unitario_centavos, criado_por_usuario_id)
         VALUES (@comandaId, 'pizza', @tamanhoId, @bordaId, 1, @precoCentavos, @criadoPorUsuarioId)`,
      )
      .run({
        comandaId: input.comandaId,
        tamanhoId: input.tamanhoId,
        bordaId: input.bordaId ?? null,
        precoCentavos,
        criadoPorUsuarioId: input.criadoPorUsuarioId,
      });
    const itemId = Number(itemInfo.lastInsertRowid);

    const fracao = fracaoIgualPorSabor(sabores.length);
    const insertSabor = db.prepare(
      "INSERT INTO item_sabores (comanda_item_id, sabor_id, fracao) VALUES (?, ?, ?)",
    );
    for (const sabor of sabores) insertSabor.run(itemId, sabor.saborId, fracao);

    inserirAdicionaisEObservacoes(db, itemId, adicionaisInfo, input.observacoes ?? []);

    baixarEstoquePorItem(db, itemId, input.criadoPorUsuarioId);

    registrarEvento(
      db,
      "item.lancado",
      { itemId, comandaId: input.comandaId, tipo: "pizza", sabores: sabores.map((s) => s.nome), borda: bordaNome },
      input.criadoPorUsuarioId,
    );

    return itemId;
  });

  return db.transaction(() => {
    const itemId = inserir();
    sincronizarBebidaPromocional(db, input.comandaId, input.criadoPorUsuarioId);
    return buscarItemPorId(db, itemId);
  })();
}

export interface ItemProdutoCalculavel {
  produtoId: number;
  tamanhoId: number;
  quantidade?: number;
  adicionalIds?: number[];
}

interface ItemProdutoCalculado {
  precoCentavos: number;
  adicionaisInfo: AdicionalInfo[];
  quantidade: number;
}

/** Mesmo raciocínio de `calcularItemPizza`: único lugar que calcula preço de produto, usado por lançamento real e preview. */
function calcularItemProduto(db: Database.Database, input: ItemProdutoCalculavel): ItemProdutoCalculado {
  const produtoPrecoRow = db
    .prepare<[number, number], { preco_centavos: number; nome: string; disponivel: number }>(
      `SELECT pp.preco_centavos, p.nome, (p.ativo AND p.disponivel_hoje) AS disponivel
       FROM produto_preco pp JOIN produtos p ON p.id = pp.produto_id
       WHERE pp.produto_id = ? AND pp.tamanho_id = ? AND p.deleted_at IS NULL`,
    )
    .get(input.produtoId, input.tamanhoId);
  if (!produtoPrecoRow) throw new Error("Produto sem preço cadastrado para este tamanho.");
  if (!produtoPrecoRow.disponivel) throw new Error(`${produtoPrecoRow.nome} está indisponível.`);

  const adicionaisInfo = buscarAdicionaisInfo(db, input.adicionalIds ?? []);
  const precoAdicionais = calcularPrecoAdicionais(
    adicionaisInfo.map((a) => ({ precoCentavos: a.precoCentavos, quantidade: a.quantidade })),
  );
  const precoCentavos = produtoPrecoRow.preco_centavos + precoAdicionais;
  const quantidade = input.quantidade ?? 1;
  if (!Number.isSafeInteger(quantidade) || quantidade <= 0) throw new Error("Quantidade inválida.");

  return { precoCentavos, adicionaisInfo, quantidade };
}

/** Preço de um produto sem lançar nada — pedido sugerido pelo cliente antes de o caixa aceitar. */
export function calcularPrecoPreviewProduto(db: Database.Database, input: ItemProdutoCalculavel): number {
  return calcularItemProduto(db, input).precoCentavos;
}

export interface AdicionarItemProdutoInput extends NovoItemProdutoInput {
  criadoPorUsuarioId: number;
}

/** Lança um item de catálogo comum (bebida, calzone, esfiha, porção, sobremesa) na comanda. */
export function adicionarItemProduto(db: Database.Database, input: AdicionarItemProdutoInput): ComandaItem {
  exigirComandaAberta(db, input.comandaId);
  const { precoCentavos, adicionaisInfo, quantidade } = calcularItemProduto(db, input);

  const inserir = db.transaction((): number => {
    const itemInfo = db
      .prepare(
        `INSERT INTO comanda_itens
           (comanda_id, tipo, produto_id, tamanho_id, quantidade, preco_unitario_centavos, criado_por_usuario_id)
         VALUES (@comandaId, 'produto', @produtoId, @tamanhoId, @quantidade, @precoCentavos, @criadoPorUsuarioId)`,
      )
      .run({
        comandaId: input.comandaId,
        produtoId: input.produtoId,
        tamanhoId: input.tamanhoId,
        quantidade,
        precoCentavos,
        criadoPorUsuarioId: input.criadoPorUsuarioId,
      });
    const itemId = Number(itemInfo.lastInsertRowid);

    inserirAdicionaisEObservacoes(db, itemId, adicionaisInfo, input.observacoes ?? []);

    baixarEstoquePorItem(db, itemId, input.criadoPorUsuarioId);

    registrarEvento(
      db,
      "item.lancado",
      { itemId, comandaId: input.comandaId, tipo: "produto", produtoId: input.produtoId, quantidade },
      input.criadoPorUsuarioId,
    );

    return itemId;
  });

  return db.transaction(() => {
    const itemId = inserir();
    sincronizarBebidaPromocional(db, input.comandaId, input.criadoPorUsuarioId);
    return buscarItemPorId(db, itemId);
  })();
}

/** Cancelar item exige motivo e registra quem cancelou (seção 5.2), e nunca depois de entregue. */
export function cancelarItem(
  db: Database.Database,
  itemId: number,
  motivo: string,
  usuarioId: number,
  atualizarPromocao = true,
): void {
  if (motivo.trim().length === 0) {
    throw new Error("Informe o motivo do cancelamento.");
  }
  const row = db
    .prepare<[number], { status: ItemStatus; cancelado_em: string | null }>(
      "SELECT status, cancelado_em FROM comanda_itens WHERE id = ?",
    )
    .get(itemId);
  if (!row) throw new Error("Item não encontrado.");
  if (row.cancelado_em != null) throw new Error("Item já cancelado.");
  if (!podeCancelarItem(row.status)) {
    throw new Error("Item já entregue não pode ser cancelado.");
  }

  const cancelar = db.transaction(() => {
    db.prepare(
      `UPDATE comanda_itens
       SET cancelado_em = strftime('%Y-%m-%dT%H:%M:%fZ','now'), cancelado_motivo = ?,
           cancelado_por_usuario_id = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = ?`,
    ).run(motivo.trim(), usuarioId, itemId);

    estornarEstoquePorItem(db, itemId, usuarioId);

    registrarAuditoria(db, {
      usuarioId,
      acao: "cancelar_item",
      entidade: "comanda_item",
      entidadeId: itemId,
      detalhes: { motivo: motivo.trim() },
    });
    registrarEvento(db, "item.cancelado", { itemId, motivo: motivo.trim() }, usuarioId);
    if (atualizarPromocao) {
      const item = buscarItemPorId(db, itemId);
      exigirComandaAberta(db, item.comandaId);
      if (item.bebidaPromocional) db.prepare("UPDATE comandas SET bebida_promocional='sem' WHERE id=?").run(item.comandaId);
      sincronizarBebidaPromocional(db, item.comandaId, usuarioId);
    }
  });
  cancelar();
}

/**
 * Alerta de pedido duplicado (seção 6, item 5) — chamado pelo renderer ANTES
 * de lançar o item, pra avisar o operador em vez de simplesmente recusar
 * (a função inteligente precisa ser "sempre recusável pelo operador").
 */
export function verificarPedidoDuplicado(db: Database.Database, input: VerificarPedidoDuplicadoInput): boolean {
  const comanda = buscarComandaComItens(db, input.comandaId);
  const candidatos: ItemParaCompararDuplicidade[] = comanda.itens
    .filter((item) => item.canceladoEm == null)
    .map((item) => ({
      tipo: item.tipo,
      tamanhoId: item.tamanhoId,
      produtoId: item.produtoId,
      bordaId: item.bordaId,
      saborIds: item.sabores.map((s) => s.saborId),
      adicionalIds: item.adicionais.map((a) => a.adicionalId),
      criadoEm: item.criadoEm,
    }));

  return existeItemDuplicadoRecente(candidatos, input, Date.now());
}

/** Atualiza o status de preparo do item (KDS/TV — seção 5.3), nunca em item já cancelado. */
export function atualizarStatusItem(
  db: Database.Database,
  itemId: number,
  novoStatus: ItemStatus,
  usuarioId: number | null = null,
): ComandaItem {
  const row = db
    .prepare<[number], { status: ItemStatus; cancelado_em: string | null }>(
      "SELECT status, cancelado_em FROM comanda_itens WHERE id = ?",
    )
    .get(itemId);
  if (!row) throw new Error("Item não encontrado.");
  if (row.cancelado_em != null) throw new Error("Item cancelado não pode mudar de status.");

  db.prepare(
    "UPDATE comanda_itens SET status = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
  ).run(novoStatus, itemId);

  const item = buscarItemPorId(db, itemId);
  if (novoStatus === "em_preparo") {
    db.prepare("UPDATE comandas SET etapa_entrega='em_preparo' WHERE id=? AND tipo='delivery' AND etapa_entrega IN ('recebido','cozinha')").run(item.comandaId);
  }
  if (novoStatus === "pronto") {
    db.prepare("UPDATE comandas SET etapa_entrega='pronto' WHERE id=? AND tipo='delivery' AND etapa_entrega IN ('recebido','cozinha','em_preparo') AND NOT EXISTS (SELECT 1 FROM comanda_itens WHERE comanda_id=? AND cancelado_em IS NULL AND status IN ('pendente','em_preparo'))").run(item.comandaId,item.comandaId);
  }
  registrarEvento(db, "item.status_mudou", { itemId, status: novoStatus }, usuarioId);

  return buscarItemPorId(db, itemId);
}

/** Fila única de itens ativos pra TV da cozinha (seção 5.3) — sem separar por estação nesta fase. */
export function listarItensParaKds(db: Database.Database): ItemKds[] {
  interface Row {
    item_id: number;
    comanda_id: number;
    comanda_tipo: ComandaTipo;
    mesa_id: number | null;
    tipo: "pizza" | "produto";
    produto_nome: string | null;
    tamanho_nome: string | null;
    tamanho_fatias: number | null;
    quantidade: number;
    status: ItemStatus;
    created_at: string;
  }

  const rows = db
    .prepare<[], Row>(
      `SELECT ci.id AS item_id, ci.comanda_id, c.tipo AS comanda_tipo, c.mesa_id,
              ci.tipo, p.nome AS produto_nome, t.nome AS tamanho_nome, t.fatias AS tamanho_fatias,
              ci.quantidade, ci.status, ci.created_at
       FROM comanda_itens ci
       JOIN comandas c ON c.id = ci.comanda_id
       LEFT JOIN produtos p ON p.id = ci.produto_id
       LEFT JOIN tamanhos t ON t.id = ci.tamanho_id
       WHERE ci.cancelado_em IS NULL AND ci.status IN ('pendente','em_preparo','pronto')
         AND c.status = 'aberta'
       ORDER BY ci.created_at ASC`,
    )
    .all();

  const saboresStmt = db.prepare<[number], { nome: string }>(
    `SELECT s.nome FROM item_sabores isa JOIN sabores s ON s.id = isa.sabor_id WHERE isa.comanda_item_id = ?`,
  );
  const observacoesStmt = db.prepare<[number], { texto: string }>(
    "SELECT texto FROM item_observacoes WHERE comanda_item_id = ?",
  );

  // Fila do forno (seção 6, itens 1 e 2): só pizzas ainda não retiradas do forno, na ordem em que chegaram.
  const filaForno: PizzaEmFila[] = rows
    .filter((row) => row.tipo === "pizza" && (row.status === "pendente" || row.status === "em_preparo"))
    .map((row) => ({
      itemId: row.item_id,
      porte: classificarPorte(row.tamanho_fatias),
      entrouEm: new Date(row.created_at).getTime(),
    }));

  const minutosPorItem = new Map(estimarTemposDePreparo(filaForno).map((e) => [e.itemId, e.minutosEstimados]));
  const fornadaPorItem = new Map<number, number>();
  sugerirFornadas(filaForno)
    .filter((fornada) => fornada.itens.length >= 2)
    .forEach((fornada, fornadaId) => {
      for (const itemId of fornada.itens) fornadaPorItem.set(itemId, fornadaId);
    });

  const comandasComFalhaDeImpressao = new Set(
    listarImpressoesCozinhaFalhas(db).map((falha) => falha.comandaId),
  );

  return rows.map((row) => {
    const descricao =
      row.tipo === "pizza"
        ? `Pizza ${row.tamanho_nome ?? ""} - ${saboresStmt
            .all(row.item_id)
            .map((s) => s.nome)
            .join("/")}`
        : `${row.quantidade}x ${row.produto_nome ?? "Item"}`;

    return {
      itemId: row.item_id,
      comandaId: row.comanda_id,
      comandaTipo: row.comanda_tipo,
      mesaId: row.mesa_id,
      descricao,
      observacoes: observacoesStmt.all(row.item_id).map((o) => o.texto),
      status: row.status,
      criadoEm: row.created_at,
      minutosEstimados: minutosPorItem.get(row.item_id) ?? null,
      fornadaId: fornadaPorItem.get(row.item_id) ?? null,
      impressaoFalhou: comandasComFalhaDeImpressao.has(row.comanda_id),
    };
  });
}

/**
 * Alerta de comanda esquecida (seção 6, item 7): comanda aberta sem novo
 * lançamento há mais de 40 minutos, ou item pronto não retirado há mais de
 * 10 minutos — os dois casos mais comuns de "a mesa foi esquecida".
 */
export function listarAlertasOperacionais(db: Database.Database): AlertasOperacionais {
  const agora = Date.now();

  interface ComandaAtividadeRow {
    comanda_id: number;
    tipo: ComandaTipo;
    mesa_id: number | null;
    mesa_numero: number | null;
    ultima_atividade: string;
  }

  const comandasAbertas = db
    .prepare<[], ComandaAtividadeRow>(
      `SELECT c.id AS comanda_id, c.tipo, c.mesa_id, m.numero AS mesa_numero,
              COALESCE(MAX(ci.created_at), c.aberta_em) AS ultima_atividade
       FROM comandas c
       LEFT JOIN comanda_itens ci ON ci.comanda_id = c.id AND ci.cancelado_em IS NULL
       LEFT JOIN mesas m ON m.id = c.mesa_id
       WHERE c.status = 'aberta' AND c.deleted_at IS NULL
       GROUP BY c.id`,
    )
    .all();

  const comandasEsquecidas: AlertaComandaEsquecida[] = comandasAbertas
    .filter((row) => estaComandaEsquecida(row.ultima_atividade, agora))
    .map((row) => ({
      comandaId: row.comanda_id,
      tipo: row.tipo,
      mesaId: row.mesa_id,
      mesaNumero: row.mesa_numero,
      minutosParada: minutosDesde(row.ultima_atividade, agora),
    }));

  interface ItemProntoRow {
    item_id: number;
    comanda_id: number;
    comanda_tipo: ComandaTipo;
    mesa_id: number | null;
    mesa_numero: number | null;
    tipo: "pizza" | "produto";
    produto_nome: string | null;
    tamanho_nome: string | null;
    quantidade: number;
    updated_at: string;
  }

  const itensProntos = db
    .prepare<[], ItemProntoRow>(
      `SELECT ci.id AS item_id, ci.comanda_id, c.tipo AS comanda_tipo, c.mesa_id, m.numero AS mesa_numero,
              ci.tipo, p.nome AS produto_nome, t.nome AS tamanho_nome, ci.quantidade, ci.updated_at
       FROM comanda_itens ci
       JOIN comandas c ON c.id = ci.comanda_id
       LEFT JOIN mesas m ON m.id = c.mesa_id
       LEFT JOIN produtos p ON p.id = ci.produto_id
       LEFT JOIN tamanhos t ON t.id = ci.tamanho_id
       WHERE ci.cancelado_em IS NULL AND ci.status = 'pronto' AND c.status = 'aberta'`,
    )
    .all();

  const saboresStmt = db.prepare<[number], { nome: string }>(
    `SELECT s.nome FROM item_sabores isa JOIN sabores s ON s.id = isa.sabor_id WHERE isa.comanda_item_id = ?`,
  );

  const itensProntosParados: AlertaItemProntoParado[] = itensProntos
    .filter((row) => estaItemProntoParado(row.updated_at, agora))
    .map((row) => ({
      itemId: row.item_id,
      comandaId: row.comanda_id,
      tipo: row.comanda_tipo,
      mesaId: row.mesa_id,
      mesaNumero: row.mesa_numero,
      descricao:
        row.tipo === "pizza"
          ? `Pizza ${row.tamanho_nome ?? ""} - ${saboresStmt
              .all(row.item_id)
              .map((s) => s.nome)
              .join("/")}`
          : `${row.quantidade}x ${row.produto_nome ?? "Item"}`,
      minutosParado: minutosDesde(row.updated_at, agora),
    }));

  const impressoesFalhas: AlertaImpressaoFalhou[] = listarImpressoesCozinhaFalhas(db).map((falha) => {
    const comanda = db
      .prepare<[number], { tipo: ComandaTipo; mesa_id: number | null; mesa_numero: number | null }>(
        `SELECT c.tipo, c.mesa_id, m.numero AS mesa_numero
         FROM comandas c LEFT JOIN mesas m ON m.id = c.mesa_id
         WHERE c.id = ?`,
      )
      .get(falha.comandaId);
    return {
      jobId: falha.jobId,
      comandaId: falha.comandaId,
      tipo: comanda?.tipo ?? "balcao",
      mesaId: comanda?.mesa_id ?? null,
      mesaNumero: comanda?.mesa_numero ?? null,
      tentativas: falha.tentativas,
      ultimoErro: falha.ultimoErro,
    };
  });

  const anomalias = listarAnomaliasOperacionais(db);
  const estoqueBaixo = listarAlertasEstoque(db);

  return { comandasEsquecidas, itensProntosParados, impressoesFalhas, anomalias, estoqueBaixo };
}

/** Comandas com todo item ativo pronto/entregue e pelo menos um pronto — painel de senhas (seção 5.4). */
export function listarComandasProntas(db: Database.Database): ComandaPronta[] {
  const comandasAbertas = db
    .prepare<[], { id: number; tipo: ComandaTipo; mesa_id: number | null }>(
      "SELECT id, tipo, mesa_id FROM comandas WHERE status = 'aberta' AND deleted_at IS NULL",
    )
    .all();

  const itensStmt = db.prepare<[number], { status: ItemStatus }>(
    "SELECT status FROM comanda_itens WHERE comanda_id = ? AND cancelado_em IS NULL",
  );

  const prontas: ComandaPronta[] = [];
  for (const comanda of comandasAbertas) {
    const itens = itensStmt.all(comanda.id);
    if (itens.length === 0) continue;
    const todosProntosOuEntregues = itens.every((i) => i.status === "pronto" || i.status === "entregue");
    const algumPronto = itens.some((i) => i.status === "pronto");
    if (todosProntosOuEntregues && algumPronto) {
      prontas.push({ comandaId: comanda.id, tipo: comanda.tipo, mesaId: comanda.mesa_id });
    }
  }
  return prontas;
}

interface ComandaItemRow {
  bebida_promocional: "guarana" | "coca" | null;
  id: number;
  comanda_id: number;
  tipo: "pizza" | "produto";
  produto_id: number | null;
  produto_nome: string | null;
  tamanho_id: number | null;
  tamanho_nome: string | null;
  borda_id: number | null;
  borda_nome: string | null;
  quantidade: number;
  preco_unitario_centavos: number;
  status: ItemStatus;
  created_at: string;
  cancelado_em: string | null;
  cancelado_motivo: string | null;
}

const SELECT_ITEM = `
  SELECT ci.id, ci.comanda_id, ci.tipo, ci.produto_id, p.nome AS produto_nome,
         ci.tamanho_id, t.nome AS tamanho_nome, ci.borda_id, b.nome AS borda_nome,
         ci.quantidade, ci.preco_unitario_centavos, ci.status, ci.created_at,
         ci.cancelado_em, ci.cancelado_motivo, ci.bebida_promocional
  FROM comanda_itens ci
  LEFT JOIN produtos p ON p.id = ci.produto_id
  LEFT JOIN tamanhos t ON t.id = ci.tamanho_id
  LEFT JOIN bordas b ON b.id = ci.borda_id
`;

function mapItemRow(db: Database.Database, row: ComandaItemRow): ComandaItem {
  const sabores = db
    .prepare<
      [number],
      { sabor_id: number; nome: string; fracao: number }
    >(
      `SELECT isa.sabor_id, s.nome, isa.fracao
       FROM item_sabores isa JOIN sabores s ON s.id = isa.sabor_id
       WHERE isa.comanda_item_id = ?`,
    )
    .all(row.id);

  const adicionais = db
    .prepare<
      [number],
      { adicional_id: number; nome: string; quantidade: number }
    >(
      `SELECT ia.adicional_id, a.nome, ia.quantidade
       FROM item_adicionais ia JOIN adicionais a ON a.id = ia.adicional_id
       WHERE ia.comanda_item_id = ?`,
    )
    .all(row.id);

  const observacoes = db
    .prepare<[number], { texto: string }>("SELECT texto FROM item_observacoes WHERE comanda_item_id = ?")
    .all(row.id);

  return {
    bebidaPromocional: row.bebida_promocional,
    id: row.id,
    comandaId: row.comanda_id,
    tipo: row.tipo,
    produtoId: row.produto_id,
    produtoNome: row.produto_nome,
    tamanhoId: row.tamanho_id,
    tamanhoNome: row.tamanho_nome,
    bordaId: row.borda_id,
    bordaNome: row.borda_nome,
    quantidade: row.quantidade,
    precoUnitarioCentavos: row.preco_unitario_centavos,
    status: row.status,
    criadoEm: row.created_at,
    canceladoEm: row.cancelado_em,
    canceladoMotivo: row.cancelado_motivo,
    sabores: sabores.map((s) => ({ saborId: s.sabor_id, nome: s.nome, fracao: s.fracao })),
    adicionais: adicionais.map((a) => ({
      adicionalId: a.adicional_id,
      nome: a.nome,
      quantidade: a.quantidade,
    })),
    observacoes: observacoes.map((o) => o.texto),
  };
}

export function buscarItemPorId(db: Database.Database, itemId: number): ComandaItem {
  const row = db.prepare<[number], ComandaItemRow>(`${SELECT_ITEM} WHERE ci.id = ?`).get(itemId);
  if (!row) throw new Error("Item não encontrado.");
  return mapItemRow(db, row);
}

export function buscarComandaComItens(db: Database.Database, comandaId: number): ComandaComItens {
  const comanda = buscarComandaPorId(db, comandaId);
  if (!comanda) throw new Error("Comanda não encontrada.");

  const rows = db
    .prepare<[number], ComandaItemRow>(`${SELECT_ITEM} WHERE ci.comanda_id = ? ORDER BY ci.id ASC`)
    .all(comandaId);
  const itens = rows.map((row) => mapItemRow(db, row));
  const totalItensCentavos = calcularTotalComanda(
    itens.map((item) => ({
      precoUnitarioCentavos: item.precoUnitarioCentavos,
      quantidade: item.quantidade,
      canceladoEm: item.canceladoEm,
    })),
  );
  const totalCentavos = totalItensCentavos + (comanda.taxaEntregaCentavos ?? 0);

  return { ...comanda, itens, totalCentavos };
}

interface PagamentoRow {
  id: number;
  comanda_id: number;
  forma: FormaPagamento;
  valor_centavos: number;
  troco_centavos: number | null;
  created_at: string;
}

function mapPagamento(row: PagamentoRow): Pagamento {
  return {
    id: row.id,
    comandaId: row.comanda_id,
    forma: row.forma,
    valorCentavos: row.valor_centavos,
    trocoCentavos: row.troco_centavos,
    createdAt: row.created_at,
  };
}

export function listarPagamentosPorComanda(db: Database.Database, comandaId: number): Pagamento[] {
  const rows = db
    .prepare<[number], PagamentoRow>(
      `SELECT id, comanda_id, forma, valor_centavos, troco_centavos, created_at
       FROM pagamentos WHERE comanda_id = ? ORDER BY id ASC`,
    )
    .all(comandaId);
  return rows.map(mapPagamento);
}

/**
 * Fecha a comanda com uma ou mais formas de pagamento (seção 5.6). A soma dos
 * pagamentos precisa bater exatamente com o total devido (desconto e taxa de
 * serviço já aplicados) — sem tolerância de arredondamento, já que tudo aqui é
 * centavos inteiros. O Pix BRCode não é montado aqui: packages/db não pode
 * depender de packages/printing, então isso fica a cargo do processo
 * principal (que tem acesso aos dois) na hora de imprimir o recibo.
 */
export function fecharComanda(
  db: Database.Database,
  input: FecharComandaInput,
  usuarioId: number,
): FechamentoComandaResultado {
  const caixaAberto = buscarCaixaAberta(db);
  if (!caixaAberto) {
    throw new Error("Abra o caixa antes de fechar comandas.");
  }

  const comanda = buscarComandaComItens(db, input.comandaId);
  if (comanda.status !== "aberta") {
    throw new Error("Comanda já está fechada.");
  }

  const configPrecificacao = buscarConfiguracoesPrecificacao(db);
  const { totalDevidoCentavos: totalBaseCentavos, descontoCentavos, taxaServicoCentavos } = calcularTotalComDescontoETaxa(
    comanda.totalCentavos,
    {
      desconto: input.desconto,
      taxaServicoAceita: comanda.tipo === "mesa" && input.taxaServicoAceita,
      taxaServicoPercentual: configPrecificacao.taxaServicoPercentual,
    },
  );

  validarSomaPagamentos(input.pagamentos, totalBaseCentavos);
  const acrescimoCreditoCentavos = input.pagamentos.reduce((total, p) => total + (p.forma === "credito" ? Math.round(p.valorCentavos * 0.05) : 0), 0);
  const totalDevidoCentavos = totalBaseCentavos + acrescimoCreditoCentavos;
  const pagamentosComTroco = input.pagamentos.map((pagamento) => ({
    ...pagamento,
    valorCentavos: pagamento.valorCentavos + (pagamento.forma === "credito" ? Math.round(pagamento.valorCentavos * 0.05) : 0),
    acrescimoCreditoCentavos: pagamento.forma === "credito" ? Math.round(pagamento.valorCentavos * 0.05) : 0,
    trocoCentavos:
      pagamento.forma === "dinheiro" && pagamento.valorRecebidoCentavos != null
        ? calcularTroco(pagamento.valorRecebidoCentavos, pagamento.valorCentavos)
        : null,
  }));

  validarSomaPagamentos(pagamentosComTroco, totalDevidoCentavos);

  const fechar = db.transaction((): void => {
    const inserirPagamento = db.prepare(
      `INSERT INTO pagamentos (comanda_id, caixa_sessao_id, forma, valor_centavos, troco_centavos, usuario_id, acrescimo_credito_centavos)
       VALUES (@comandaId, @caixaSessaoId, @forma, @valorCentavos, @trocoCentavos, @usuarioId, @acrescimoCreditoCentavos)`,
    );
    for (const pagamento of pagamentosComTroco) {
      inserirPagamento.run({
        comandaId: input.comandaId,
        caixaSessaoId: caixaAberto.id,
        forma: pagamento.forma,
        acrescimoCreditoCentavos: pagamento.acrescimoCreditoCentavos,
        valorCentavos: pagamento.valorCentavos,
        trocoCentavos: pagamento.trocoCentavos,
        usuarioId,
      });
    }

    db.prepare(
      `UPDATE comandas SET status = 'fechada', fechada_em = strftime('%Y-%m-%dT%H:%M:%fZ','now'),
       pagamento_previsto = ?, updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?`,
    ).run(input.pagamentos.length === 1 ? input.pagamentos[0]!.forma : null, input.comandaId);

    if (comanda.tipo === "mesa" && comanda.mesaId != null) {
      db.prepare(
        "UPDATE mesas SET status = 'livre', updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
      ).run(comanda.mesaId);
    }

    registrarEvento(
      db,
      "comanda.fechada",
      { comandaId: input.comandaId, totalDevidoCentavos, formas: pagamentosComTroco.map((p) => p.forma) },
      usuarioId,
    );
    if (input.desconto) {
      registrarAuditoria(db, {
        usuarioId,
        acao: "aplicar_desconto",
        entidade: "comanda",
        entidadeId: input.comandaId,
        detalhes: { ...input.desconto, descontoCentavos },
      });
    }
    registrarAuditoria(db, {
      usuarioId,
      acao: "fechar_comanda",
      entidade: "comanda",
      entidadeId: input.comandaId,
      detalhes: { totalDevidoCentavos, taxaServicoCentavos, formas: pagamentosComTroco.map((p) => p.forma) },
    });
  });
  fechar();

  return {
    comanda: buscarComandaPorId(db, input.comandaId)!,
    acrescimoCreditoCentavos,
    totalOriginalCentavos: comanda.totalCentavos,
    descontoCentavos,
    taxaServicoCentavos,
    totalDevidoCentavos,
    pagamentos: listarPagamentosPorComanda(db, input.comandaId),
    pixBRCode: null,
  };
}

export function configurarPedido(db: Database.Database, id: number, pagamento: FormaPagamento | null, etapa: import("@castelinho/shared").EtapaEntrega, usuarioId: number): ComandaComItens {
  return db.transaction(() => {
    const pedido = buscarComandaPorId(db, id);
    if (!pedido) throw new Error("Pedido inexistente.");
    if (pagamento !== null && !["dinheiro","debito","credito","pix","online","fiado"].includes(pagamento)) throw new Error("Pagamento invalido.");
    if (!["recebido","cozinha","em_preparo","pronto","saiu_entrega","entregue"].includes(etapa)) throw new Error("Etapa invalida.");
    if (pedido.status === "fechada" && pagamento !== pedido.pagamentoPrevisto) throw new Error("Pagamento ja registrado.");
    db.prepare("UPDATE comandas SET pagamento_previsto=?, etapa_entrega=?, updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND deleted_at IS NULL").run(pagamento, etapa, id);
    registrarAuditoria(db, {usuarioId, acao:"configurar_pedido", entidade:"comanda", entidadeId:id, detalhes:{pagamento, etapa}});
    registrarEvento(db, "item.status_mudou", {comandaId:id}, usuarioId);
    return buscarComandaComItens(db,id);
  })();
}

export function listarDeliveryEmAndamento(db: Database.Database): Comanda[] {
  return db.prepare<[], ComandaRow>("SELECT * FROM comandas WHERE tipo='delivery' AND deleted_at IS NULL AND etapa_entrega!='entregue' ORDER BY aberta_em").all().map(mapComanda);
}

export function vincularClienteDelivery(db: Database.Database, id: number, clienteId: number, enderecoId: number, usuarioId: number): ComandaComItens {
  return db.transaction(() => {
    const pedido = exigirComandaAberta(db, id);
    if (pedido.tipo !== "delivery") throw new Error("O pedido precisa ser delivery.");
    if (listarPagamentosPorComanda(db, id).length) throw new Error("O pedido possui pagamentos.");
    if (pedido.clienteId === clienteId && pedido.enderecoId === enderecoId) return buscarComandaComItens(db,id);
    const endereco = db.prepare<[number, number], {taxa: number}>(
      `SELECT COALESCE(bt.taxa_centavos,0) AS taxa FROM enderecos e
       JOIN clientes cl ON cl.id=e.cliente_id
       LEFT JOIN bairros_taxa bt ON bt.id=e.bairro_taxa_id
       WHERE e.id=? AND e.cliente_id=? AND e.deleted_at IS NULL AND cl.deleted_at IS NULL`
    ).get(enderecoId, clienteId);
    if (!endereco) throw new Error("Selecione um endereco valido desse cliente.");
    db.prepare(`UPDATE comandas SET cliente_id=?,endereco_id=?,taxa_entrega_centavos=?,
      nota_entrega_json=NULL,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?`)
      .run(clienteId,enderecoId,endereco.taxa,id);
    registrarAuditoria(db, {usuarioId,acao:"vincular_cliente_delivery",entidade:"comanda",entidadeId:id,
      detalhes:{clienteId,enderecoId,taxaEntregaCentavos:endereco.taxa}});
    registrarEvento(db,"item.status_mudou",{comandaId:id},usuarioId);
    return buscarComandaComItens(db,id);
  })();
}
