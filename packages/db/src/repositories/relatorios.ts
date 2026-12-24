import type Database from "better-sqlite3";
import type { RelatorioDiario } from "@castelinho/shared";
import { resumoFinanceiro } from "./financeiro";
import {
  calcularCurvaAbc,
  calcularFechamentoDoDia,
  calcularMapaDeCalor,
  calcularRanking,
  calcularTempoPreparoPorEstacao,
  combinarCancelamentosEDescontos,
  type CanalVenda as CanalVendaCore,
  type ContagemPorOperador,
  type ItemComTempoDePreparo,
  type ItemVendido,
  type OcorrenciaMovimento,
  type PagamentoParaFechamento,
} from "@castelinho/core";
import type {
  CelulaMapaCalor,
  ComandaTipo,
  EstatisticaPreparo,
  FechamentoDoDia,
  HistoricoPreco,
  ProdutoAbc,
  RankingSabor,
  RelatorioOperador,
} from "@castelinho/shared";

function dataLocalIso(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

function canalDoTipo(tipo: ComandaTipo): CanalVendaCore {
  if (tipo === "mesa" || tipo === "balcao") return "salao";
  if (tipo === "retirada") return "retirada";
  return "delivery";
}

/**
 * Fechamento do dia (seção 5.8): soma os pagamentos do dia calendário local
 * (não por sessão de caixa — um dia pode ter mais de uma sessão), agrupando
 * por forma de pagamento e por canal (salão/retirada/delivery).
 */
export function relatorioFechamentoDoDia(db: Database.Database, dataIso?: string): FechamentoDoDia {
  const dataAlvo = dataIso ?? dataLocalIso(new Date());

  interface Row {
    comanda_id: number;
    forma: string;
    valor_centavos: number;
    tipo: ComandaTipo;
    created_at: string;
  }
  const rows = db
    .prepare<[], Row>(
      `SELECT p.comanda_id, p.forma, p.valor_centavos, c.tipo, p.created_at
       FROM pagamentos p
       JOIN comandas c ON c.id = p.comanda_id`,
    )
    .all();

  const pagamentos: PagamentoParaFechamento[] = rows
    .filter((row) => dataLocalIso(new Date(row.created_at)) === dataAlvo)
    .map((row) => ({
      comandaId: row.comanda_id,
      forma: row.forma,
      valorCentavos: row.valor_centavos,
      canal: canalDoTipo(row.tipo),
    }));

  return calcularFechamentoDoDia(pagamentos);
}

function descreverEntidadePreco(db: Database.Database, entidade: string, entidadeId: string | null): string | null {
  if (!entidadeId) return null;

  if (entidade === "sabor_preco" || entidade === "produto_preco") {
    const [idTexto, tamanhoIdTexto] = entidadeId.split(":");
    const id = Number(idTexto);
    const tamanhoId = Number(tamanhoIdTexto);
    const tabela = entidade === "sabor_preco" ? "sabores" : "produtos";
    const item = db.prepare<[number], { nome: string }>(`SELECT nome FROM ${tabela} WHERE id = ?`).get(id);
    if (!item) return null;
    const tamanho = db.prepare<[number], { nome: string }>("SELECT nome FROM tamanhos WHERE id = ?").get(tamanhoId);
    return tamanho ? `${item.nome} (${tamanho.nome})` : item.nome;
  }
  if (entidade === "borda") {
    const borda = db
      .prepare<[number], { nome: string }>("SELECT nome FROM bordas WHERE id = ?")
      .get(Number(entidadeId));
    return borda ? `Borda ${borda.nome}` : null;
  }
  if (entidade === "adicional") {
    const adicional = db
      .prepare<[number], { nome: string }>("SELECT nome FROM adicionais WHERE id = ?")
      .get(Number(entidadeId));
    return adicional ? `Adicional ${adicional.nome}` : null;
  }
  return null;
}

/**
 * Histórico de alteração de preço (seção 5.7) — os dados já são gravados na
 * auditoria toda vez que `atualizarPreco*` roda; aqui só lê e traduz pro
 * nome do item, sem precisar de tabela nova nenhuma.
 */
export function listarHistoricoPrecos(db: Database.Database, limite = 100): HistoricoPreco[] {
  interface Row {
    created_at: string;
    usuario_id: number | null;
    entidade: string;
    entidade_id: string | null;
    detalhes: string | null;
  }
  const rows = db
    .prepare<[number], Row>(
      `SELECT created_at, usuario_id, entidade, entidade_id, detalhes
       FROM auditoria
       WHERE acao = 'alterar_preco'
       ORDER BY id DESC
       LIMIT ?`,
    )
    .all(limite);

  return rows
    .map((row): HistoricoPreco | null => {
      if (!row.detalhes) return null;
      let detalhes: { precoAnteriorCentavos: number | null; precoNovoCentavos: number };
      try {
        detalhes = JSON.parse(row.detalhes);
      } catch {
        return null;
      }

      const itemDescricao = descreverEntidadePreco(db, row.entidade, row.entidade_id);
      if (!itemDescricao) return null;

      const usuarioNome = row.usuario_id
        ? (db.prepare<[number], { nome: string }>("SELECT nome FROM usuarios WHERE id = ?").get(row.usuario_id)
            ?.nome ?? "—")
        : "—";

      return {
        dataIso: row.created_at,
        usuarioNome,
        itemDescricao,
        precoAnteriorCentavos: detalhes.precoAnteriorCentavos,
        precoNovoCentavos: detalhes.precoNovoCentavos,
      };
    })
    .filter((historico): historico is HistoricoPreco => historico != null);
}

/**
 * Ranking de sabores (seção 5.8) — conta cada aparição do sabor num item
 * ativo (pizza inteira ou meio a meio), com a receita dividida igualmente
 * entre os sabores do mesmo item (mesma lógica de "quem sai mais", não
 * contabilidade fiscal exata).
 */
export function rankingDeSabores(db: Database.Database, limite = 20): RankingSabor[] {
  interface Row {
    sabor_nome: string;
    preco_unitario_centavos: number;
    num_sabores: number;
  }
  const rows = db
    .prepare<[], Row>(
      `SELECT s.nome AS sabor_nome, ci.preco_unitario_centavos,
              (SELECT COUNT(*) FROM item_sabores isa2 WHERE isa2.comanda_item_id = ci.id) AS num_sabores
       FROM comanda_itens ci
       JOIN item_sabores isa ON isa.comanda_item_id = ci.id
       JOIN sabores s ON s.id = isa.sabor_id
       JOIN comandas c ON c.id = ci.comanda_id
       WHERE ci.cancelado_em IS NULL AND c.deleted_at IS NULL`,
    )
    .all();

  const itens: ItemVendido[] = rows.map((row) => ({
    chave: row.sabor_nome,
    receitaCentavos: Math.round(row.preco_unitario_centavos / row.num_sabores),
  }));

  return calcularRanking(itens)
    .slice(0, limite)
    .map((item) => ({ nome: item.chave, quantidade: item.quantidade, receitaCentavos: item.receitaCentavos }));
}

/** Curva ABC de produtos (seção 5.8) — só produtos de catálogo (bebida, sobremesa etc.), não pizza. */
export function curvaAbcDeProdutos(db: Database.Database): ProdutoAbc[] {
  interface Row {
    produto_nome: string;
    preco_unitario_centavos: number;
    quantidade: number;
  }
  const rows = db
    .prepare<[], Row>(
      `SELECT p.nome AS produto_nome, ci.preco_unitario_centavos, ci.quantidade
       FROM comanda_itens ci
       JOIN produtos p ON p.id = ci.produto_id
       JOIN comandas c ON c.id = ci.comanda_id
       WHERE ci.tipo = 'produto' AND ci.cancelado_em IS NULL AND c.deleted_at IS NULL`,
    )
    .all();

  const itens: ItemVendido[] = rows.map((row) => ({
    chave: row.produto_nome,
    receitaCentavos: row.preco_unitario_centavos * row.quantidade,
    quantidade: row.quantidade,
  }));

  return calcularCurvaAbc(itens).map((item) => ({
    nome: item.chave,
    quantidade: item.quantidade,
    receitaCentavos: item.receitaCentavos,
    percentualReceita: item.percentualReceita,
    percentualAcumulado: item.percentualAcumulado,
    classe: item.classe,
  }));
}

/**
 * Mapa de calor de movimento (seção 5.8): quantas comandas abriram em cada
 * dia da semana × hora — usa `aberta_em` (todo tipo de comanda, não só
 * pizza), no fuso horário local do computador do caixa.
 */
export function mapaDeCalorMovimento(db: Database.Database): CelulaMapaCalor[] {
  const rows = db
    .prepare<[], { aberta_em: string }>("SELECT aberta_em FROM comandas WHERE deleted_at IS NULL")
    .all();

  const ocorrencias: OcorrenciaMovimento[] = rows.map((row) => {
    const data = new Date(row.aberta_em);
    return { diaSemana: data.getDay(), hora: data.getHours() };
  });

  return calcularMapaDeCalor(ocorrencias);
}

/**
 * Tempo médio de preparo por estação e taxa de SLA (seção 5.8): olha o
 * evento `item.status_mudou` gravado quando o item vira 'pronto' (a coluna
 * `updated_at` do item é sobrescrita depois, quando ele vira 'entregue', então
 * só o evento preserva esse instante) e mede contra o `created_at` do item.
 */
export function tempoPreparoPorEstacao(db: Database.Database): EstatisticaPreparo[] {
  interface Row {
    tipo: "pizza" | "produto";
    item_created_at: string;
    pronto_em: string;
  }
  const rows = db
    .prepare<[], Row>(
      `SELECT ci.tipo, ci.created_at AS item_created_at, MIN(e.created_at) AS pronto_em
       FROM comanda_itens ci
       JOIN eventos e ON e.tipo = 'item.status_mudou'
         AND json_extract(e.payload, '$.itemId') = ci.id
         AND json_extract(e.payload, '$.status') = 'pronto'
       WHERE ci.cancelado_em IS NULL
       GROUP BY ci.id`,
    )
    .all();

  const itens: ItemComTempoDePreparo[] = rows.map((row) => ({
    tipo: row.tipo,
    minutosDePreparo:
      (new Date(row.pronto_em).getTime() - new Date(row.item_created_at).getTime()) / 60_000,
  }));

  return calcularTempoPreparoPorEstacao(itens);
}

/**
 * Cancelamentos e descontos por operador (seção 5.8) — relatório factual,
 * sem limiar de anomalia (isso já existe em separado, seção 6 item 8); aqui
 * é só "quanto cada um cancelou/descontou", pra auditoria e conferência.
 */
export function relatorioCancelamentosEDescontosPorOperador(db: Database.Database): RelatorioOperador[] {
  interface CancelamentoRow {
    usuario_id: number;
    quantidade: number;
    valor_centavos: number;
  }
  const cancelamentoRows = db
    .prepare<[], CancelamentoRow>(
      `SELECT cancelado_por_usuario_id AS usuario_id, COUNT(*) AS quantidade,
              SUM(preco_unitario_centavos * quantidade) AS valor_centavos
       FROM comanda_itens
       WHERE cancelado_em IS NOT NULL AND cancelado_por_usuario_id IS NOT NULL
       GROUP BY cancelado_por_usuario_id`,
    )
    .all();

  interface DescontoRow {
    usuario_id: number;
    quantidade: number;
  }
  const descontoRows = db
    .prepare<[], DescontoRow>(
      `SELECT usuario_id, COUNT(*) AS quantidade
       FROM auditoria
       WHERE acao = 'aplicar_desconto' AND usuario_id IS NOT NULL
       GROUP BY usuario_id`,
    )
    .all();

  const cancelamentos: ContagemPorOperador[] = cancelamentoRows.map((row) => ({
    usuarioId: row.usuario_id,
    quantidade: row.quantidade,
    valorCentavos: row.valor_centavos,
  }));

  // O valor do desconto vive dentro do JSON de `detalhes`, não numa coluna — soma linha a linha.
  const descontoDetalhesStmt = db.prepare<[number], { detalhes: string }>(
    "SELECT detalhes FROM auditoria WHERE acao = 'aplicar_desconto' AND usuario_id = ?",
  );
  const descontos: ContagemPorOperador[] = descontoRows.map((row) => {
    const valorCentavos = descontoDetalhesStmt
      .all(row.usuario_id)
      .reduce((soma, linha) => {
        try {
          const detalhes = JSON.parse(linha.detalhes) as { descontoCentavos?: number };
          return soma + (detalhes.descontoCentavos ?? 0);
        } catch {
          return soma;
        }
      }, 0);
    return { usuarioId: row.usuario_id, quantidade: row.quantidade, valorCentavos };
  });

  const nomeStmt = db.prepare<[number], { nome: string }>("SELECT nome FROM usuarios WHERE id = ?");

  return combinarCancelamentosEDescontos(cancelamentos, descontos).map((linha) => ({
    ...linha,
    usuarioNome: nomeStmt.get(linha.usuarioId)?.nome ?? "Desconhecido",
  }));
}

function itensVendidosNoDia(db: Database.Database, inicio: string, fim: string): RelatorioDiario["itensVendidos"] {
  const vendidos = db.prepare<[string, string], { tipo: string; tamanho_id: number | null; tamanho_nome: string; produto_nome: string; quantidade: number; total: number }>(`
    SELECT ci.tipo, ci.tamanho_id, COALESCE(t.nome, 'Sem tamanho') AS tamanho_nome,
      COALESCE(p.nome, 'Produto') AS produto_nome, SUM(ci.quantidade) AS quantidade,
      SUM(ci.quantidade * ci.preco_unitario_centavos) AS total
    FROM comanda_itens ci JOIN comandas c ON c.id=ci.comanda_id
    LEFT JOIN tamanhos t ON t.id=ci.tamanho_id LEFT JOIN produtos p ON p.id=ci.produto_id
    WHERE c.status='fechada' AND c.deleted_at IS NULL AND ci.cancelado_em IS NULL
      AND c.fechada_em >= ? AND c.fechada_em < ?
    GROUP BY ci.tipo, ci.tamanho_id, ci.produto_id ORDER BY t.ordem, p.nome
  `).all(inicio, fim);
  const pizzas = new Map<number | null, RelatorioDiario["itensVendidos"]["pizzasPorTamanho"][number]>();
  for (const tamanho of db.prepare<[], { id: number; nome: string }>("SELECT id,nome FROM tamanhos WHERE ativo=1 AND fatias IS NOT NULL ORDER BY ordem").all()) {
    pizzas.set(tamanho.id, { tamanhoId: tamanho.id, tamanhoNome: tamanho.nome, quantidade: 0, totalCentavos: 0 });
  }
  const produtosPorTamanho: RelatorioDiario["itensVendidos"]["produtosPorTamanho"] = [];
  for (const item of vendidos) {
    if (item.tipo === 'pizza') {
      const linha = pizzas.get(item.tamanho_id) ?? { tamanhoId: item.tamanho_id, tamanhoNome: item.tamanho_nome, quantidade: 0, totalCentavos: 0 };
      linha.quantidade += item.quantidade; linha.totalCentavos += item.total; pizzas.set(item.tamanho_id, linha);
    } else produtosPorTamanho.push({ produtoNome: item.produto_nome, tamanhoNome: item.tamanho_nome, quantidade: item.quantidade, totalCentavos: item.total });
  }
  const saboresPorTamanho = db.prepare<[string, string], { saborNome: string; tamanhoNome: string; quantidadeEquivalente: number }>(`
    SELECT s.nome AS saborNome, COALESCE(t.nome,'Sem tamanho') AS tamanhoNome,
      SUM(ci.quantidade * isa.fracao) AS quantidadeEquivalente
    FROM comanda_itens ci JOIN comandas c ON c.id=ci.comanda_id
    JOIN item_sabores isa ON isa.comanda_item_id=ci.id JOIN sabores s ON s.id=isa.sabor_id
    LEFT JOIN tamanhos t ON t.id=ci.tamanho_id
    WHERE ci.tipo='pizza' AND ci.cancelado_em IS NULL AND c.status='fechada' AND c.deleted_at IS NULL
      AND c.fechada_em >= ? AND c.fechada_em < ?
    GROUP BY isa.sabor_id, ci.tamanho_id ORDER BY t.ordem, s.nome
  `).all(inicio, fim);
  const pizzasPorTamanho = [...pizzas.values()];
  return { pizzasPorTamanho, produtosPorTamanho, saboresPorTamanho,
    quantidadePizzas: pizzasPorTamanho.reduce((total, item) => total + item.quantidade, 0),
    quantidadeProdutos: produtosPorTamanho.reduce((total, item) => total + item.quantidade, 0) };
}

export function relatorioDiario(db: Database.Database, dataIso: string): RelatorioDiario {
  if (typeof dataIso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(dataIso)) {
    throw new Error("Escolha uma data válida para o relatório.");
  }
  const data = new Date(dataIso + "T12:00:00");
  if (!Number.isFinite(data.getTime()) || dataLocalIso(data) !== dataIso) {
    throw new Error("Escolha uma data válida para o relatório.");
  }
  const inicio = new Date(data.getFullYear(), data.getMonth(), data.getDate());
  const fim = new Date(data.getFullYear(), data.getMonth(), data.getDate() + 1);
  return db.transaction(() => {
    const movimentos = db.prepare<[string, string], { tipo: string; total: number }>(
      "SELECT tipo, SUM(valor_centavos) AS total FROM caixa_movimentos WHERE created_at >= ? AND created_at < ? GROUP BY tipo",
    ).all(inicio.toISOString(), fim.toISOString());
    const abertos = db.prepare<[string, string], { total: number }>(
      "SELECT COUNT(*) AS total FROM comandas WHERE status = 'aberta' AND deleted_at IS NULL AND aberta_em >= ? AND aberta_em < ?",
    ).get(inicio.toISOString(), fim.toISOString())!;
    return {
      dataIso, geradoEm: new Date().toISOString(),
      vendas: relatorioFechamentoDoDia(db, dataIso),
      financeiro: resumoFinanceiro(db, dataIso, dataIso),
      suprimentosCentavos: movimentos.find((m) => m.tipo === "suprimento")?.total ?? 0,
      sangriasCentavos: movimentos.find((m) => m.tipo === "sangria")?.total ?? 0,
      pedidosAbertos: abertos.total,
      itensVendidos: itensVendidosNoDia(db, inicio.toISOString(), fim.toISOString()),
    };
  })();
}
