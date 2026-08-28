import type Database from "better-sqlite3";
import { calcularNivelEstoque } from "@castelinho/core";
import type {
  AjustarEstoqueInput,
  AlertaEstoqueBaixo,
  CategoriaInsumo,
  EntidadeFichaTecnica,
  Insumo,
  ItemFichaTecnica,
  MovimentoEstoqueRelatorio,
  NovoInsumoInput,
  RelatorioBebidaEstoque,
  AtualizarInsumoInput,
  SalvarFichaTecnicaInput,
  StatusInsumo,
  TipoMovimentoEstoque,
  UnidadeInsumo,
} from "@castelinho/shared";
import { registrarAuditoria } from "./eventos";

const JANELA_HORAS_PADRAO = 24;

interface InsumoRow {
  id: number;
  nome: string;
  unidade: UnidadeInsumo;
  estoque_atual: number;
  estoque_minimo: number;
  ativo: number;
  categoria: CategoriaInsumo;
  produto_id: number | null;
  custo_medio_millicentavos: number;
}

function mapInsumo(row: InsumoRow): Insumo {
  return {
    id: row.id,
    nome: row.nome,
    unidade: row.unidade,
    estoqueAtual: row.estoque_atual,
    estoqueMinimo: row.estoque_minimo,
    ativo: row.ativo === 1,
    categoria: row.categoria,
    produtoId: row.produto_id,
    custoMedioMillicentavos: row.custo_medio_millicentavos,
  };
}

function validarNomeInsumo(nome: string): string {
  const limpo = nome.trim();
  if (limpo.length === 0) throw new Error("Informe o nome do insumo.");
  return limpo;
}

export function criarInsumo(db: Database.Database, input: NovoInsumoInput, usuarioId: number): number {
  const nome = validarNomeInsumo(input.nome);
  if (input.estoqueMinimo < 0) throw new Error("Estoque mínimo não pode ser negativo.");
  const estoqueInicial = input.estoqueInicial ?? 0;
  if (estoqueInicial < 0) throw new Error("Estoque inicial não pode ser negativo.");
  const custoInicialCentavos = input.custoInicialCentavos ?? 0;
  if (!Number.isInteger(custoInicialCentavos) || custoInicialCentavos < 0) {
    throw new Error("Custo inicial inválido.");
  }

  const info = db
    .prepare(
      `INSERT INTO insumos (nome, unidade, estoque_atual, estoque_minimo, categoria, produto_id)
       VALUES (@nome, @unidade, 0, @estoqueMinimo, @categoria, @produtoId)`,
    )
    .run({
      nome,
      unidade: input.unidade,
      estoqueMinimo: input.estoqueMinimo,
      categoria: input.categoria ?? "ingrediente",
      produtoId: input.produtoId ?? null,
    });
  const id = Number(info.lastInsertRowid);

  if (estoqueInicial > 0) {
    registrarMovimentoEstoque(db, {
      insumoId: id,
      tipo: "compra",
      quantidade: estoqueInicial,
      comandaItemId: null,
      usuarioId,
      observacao: "Estoque inicial",
      custoTotalCentavos: custoInicialCentavos,
    });
  }

  registrarAuditoria(db, {
    usuarioId,
    acao: "criar_insumo",
    entidade: "insumo",
    entidadeId: id,
    detalhes: { nome, unidade: input.unidade, estoqueInicial, estoqueMinimo: input.estoqueMinimo, custoInicialCentavos },
  });

  return id;
}

export function listarInsumos(db: Database.Database): Insumo[] {
  return db
    .prepare<[], InsumoRow>(
      `SELECT id, nome, unidade, estoque_atual, estoque_minimo, ativo,
              categoria, produto_id, custo_medio_millicentavos
       FROM insumos WHERE deleted_at IS NULL ORDER BY categoria, nome`,
    )
    .all()
    .map(mapInsumo);
}

function buscarInsumo(db: Database.Database, id: number): InsumoRow {
  const row = db
    .prepare<[number], InsumoRow>(
      `SELECT id, nome, unidade, estoque_atual, estoque_minimo, ativo,
              categoria, produto_id, custo_medio_millicentavos
       FROM insumos WHERE id = ? AND deleted_at IS NULL`,
    )
    .get(id);
  if (!row) throw new Error("Insumo não encontrado.");
  return row;
}

export function atualizarInsumo(
  db: Database.Database,
  id: number,
  input: AtualizarInsumoInput,
  usuarioId: number,
): void {
  buscarInsumo(db, id);
  const nome = input.nome !== undefined ? validarNomeInsumo(input.nome) : undefined;
  if (input.estoqueMinimo !== undefined && input.estoqueMinimo < 0) {
    throw new Error("Estoque mínimo não pode ser negativo.");
  }

  db.prepare(
    `UPDATE insumos
     SET nome = COALESCE(@nome, nome),
         unidade = COALESCE(@unidade, unidade),
         estoque_minimo = COALESCE(@estoqueMinimo, estoque_minimo),
         categoria = COALESCE(@categoria, categoria),
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
     WHERE id = @id`,
  ).run({
    id,
    nome: nome ?? null,
    unidade: input.unidade ?? null,
    estoqueMinimo: input.estoqueMinimo ?? null,
    categoria: input.categoria ?? null,
  });

  registrarAuditoria(db, { usuarioId, acao: "atualizar_insumo", entidade: "insumo", entidadeId: id, detalhes: input });
}

export function excluirInsumo(db: Database.Database, id: number, usuarioId: number): void {
  buscarInsumo(db, id);
  db.prepare(
    "UPDATE insumos SET deleted_at = strftime('%Y-%m-%dT%H:%M:%fZ','now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id = ?",
  ).run(id);
  registrarAuditoria(db, { usuarioId, acao: "excluir_insumo", entidade: "insumo", entidadeId: id, detalhes: null });
}

/** Baixa/estorno/compra/ajuste — sempre atualiza `insumos.estoque_atual` e grava o saldo resultante no movimento. */
function registrarMovimentoEstoque(
  db: Database.Database,
  params: {
    insumoId: number;
    tipo: TipoMovimentoEstoque;
    quantidade: number;
    comandaItemId: number | null;
    usuarioId: number | null;
    observacao: string | null;
    custoTotalCentavos?: number;
  },
): void {
  const insumo = db
    .prepare<[number], { estoque_atual: number; custo_medio_millicentavos: number }>(
      "SELECT estoque_atual, custo_medio_millicentavos FROM insumos WHERE id = ?",
    )
    .get(params.insumoId);
  // Insumo pode ter sido excluído depois de a ficha técnica ter sido cadastrada — ignora silenciosamente.
  if (!insumo) return;

  const saldoApos = insumo.estoque_atual + params.quantidade;
  let custoMedioMillicentavos = insumo.custo_medio_millicentavos;
  if (params.tipo === "compra" && params.quantidade > 0 && params.custoTotalCentavos != null && saldoApos > 0) {
    const valorAnteriorMillicentavos = Math.max(insumo.estoque_atual, 0) * custoMedioMillicentavos;
    custoMedioMillicentavos = Math.round(
      (valorAnteriorMillicentavos + params.custoTotalCentavos * 1000) / saldoApos,
    );
  }

  const custoDoMovimentoCentavos =
    params.custoTotalCentavos ??
    Math.round((Math.abs(params.quantidade) * insumo.custo_medio_millicentavos) / 1000) *
      (params.tipo === "estorno" ? -1 : 1);

  db.prepare(
    `UPDATE insumos
     SET estoque_atual = ?, custo_medio_millicentavos = ?,
         updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
     WHERE id = ?`,
  ).run(saldoApos, custoMedioMillicentavos, params.insumoId);
  db.prepare(
    `INSERT INTO movimento_estoque
       (insumo_id, tipo, quantidade, saldo_apos, comanda_item_id, usuario_id, observacao, custo_total_centavos)
     VALUES
       (@insumoId, @tipo, @quantidade, @saldoApos, @comandaItemId, @usuarioId, @observacao, @custoTotalCentavos)`,
  ).run({
    insumoId: params.insumoId,
    tipo: params.tipo,
    quantidade: params.quantidade,
    saldoApos,
    comandaItemId: params.comandaItemId,
    usuarioId: params.usuarioId,
    observacao: params.observacao,
    custoTotalCentavos: custoDoMovimentoCentavos,
  });
}

export function ajustarEstoque(db: Database.Database, input: AjustarEstoqueInput, usuarioId: number): void {
  if (input.tipo === "compra" && input.quantidade <= 0) {
    throw new Error("Quantidade de compra deve ser maior que zero.");
  }
  if (input.tipo === "ajuste" && input.quantidade === 0) {
    throw new Error("Informe uma quantidade diferente de zero pro ajuste.");
  }
  if (input.custoTotalCentavos != null && (!Number.isInteger(input.custoTotalCentavos) || input.custoTotalCentavos < 0)) {
    throw new Error("Custo total inválido.");
  }
  buscarInsumo(db, input.insumoId);

  registrarMovimentoEstoque(db, {
    insumoId: input.insumoId,
    tipo: input.tipo,
    quantidade: input.quantidade,
    comandaItemId: null,
    usuarioId,
    observacao: input.observacao?.trim() || null,
    custoTotalCentavos: input.tipo === "compra" ? input.custoTotalCentavos : undefined,
  });
}

interface FichaTecnicaRow {
  insumo_id: number;
  insumo_nome: string;
  unidade: UnidadeInsumo;
  quantidade: number;
}

export function buscarFichaTecnica(
  db: Database.Database,
  entidadeTipo: EntidadeFichaTecnica,
  entidadeId: number,
): ItemFichaTecnica[] {
  return db
    .prepare<[EntidadeFichaTecnica, number], FichaTecnicaRow>(
      `SELECT ft.insumo_id, i.nome AS insumo_nome, i.unidade, ft.quantidade
       FROM ficha_tecnica ft
       JOIN insumos i ON i.id = ft.insumo_id
       WHERE ft.entidade_tipo = ? AND ft.entidade_id = ? AND i.deleted_at IS NULL
       ORDER BY i.nome`,
    )
    .all(entidadeTipo, entidadeId)
    .map((row) => ({ insumoId: row.insumo_id, insumoNome: row.insumo_nome, unidade: row.unidade, quantidade: row.quantidade }));
}

/** Substitui a ficha técnica inteira da entidade — mais simples que fazer diff, e o volume de linhas é sempre pequeno. */
export function salvarFichaTecnica(db: Database.Database, input: SalvarFichaTecnicaInput, usuarioId: number): void {
  for (const item of input.itens) {
    if (item.quantidade <= 0) throw new Error("Quantidade de insumo deve ser maior que zero.");
  }

  const salvar = db.transaction(() => {
    db.prepare("DELETE FROM ficha_tecnica WHERE entidade_tipo = ? AND entidade_id = ?").run(
      input.entidadeTipo,
      input.entidadeId,
    );
    const inserir = db.prepare(
      "INSERT INTO ficha_tecnica (entidade_tipo, entidade_id, insumo_id, quantidade) VALUES (?, ?, ?, ?)",
    );
    for (const item of input.itens) {
      inserir.run(input.entidadeTipo, input.entidadeId, item.insumoId, item.quantidade);
    }

    registrarAuditoria(db, {
      usuarioId,
      acao: "salvar_ficha_tecnica",
      entidade: input.entidadeTipo,
      entidadeId: input.entidadeId,
      detalhes: { itens: input.itens },
    });
  });
  salvar();
}

interface ConsumoRow {
  insumo_id: number;
  quantidade: number;
}

/** Soma, por insumo, tudo que o item consome (sabor(es) × fração, borda, produto × quantidade, adicionais). */
function calcularConsumosDoItem(db: Database.Database, itemId: number): Map<number, number> {
  const item = db
    .prepare<[number], { tipo: "pizza" | "produto"; produto_id: number | null; borda_id: number | null; quantidade: number }>(
      "SELECT tipo, produto_id, borda_id, quantidade FROM comanda_itens WHERE id = ?",
    )
    .get(itemId);
  if (!item) return new Map();

  const consumos = new Map<number, number>();
  const somar = (linhas: ConsumoRow[]) => {
    for (const linha of linhas) {
      consumos.set(linha.insumo_id, (consumos.get(linha.insumo_id) ?? 0) + linha.quantidade);
    }
  };

  if (item.produto_id != null) {
    somar(
      db
        .prepare<[number, number], ConsumoRow>(
          `SELECT insumo_id, quantidade * ? AS quantidade FROM ficha_tecnica WHERE entidade_tipo = 'produto' AND entidade_id = ?`,
        )
        .all(item.quantidade, item.produto_id),
    );
  }

  if (item.borda_id != null) {
    somar(
      db
        .prepare<[number], ConsumoRow>(
          `SELECT insumo_id, quantidade FROM ficha_tecnica WHERE entidade_tipo = 'borda' AND entidade_id = ?`,
        )
        .all(item.borda_id),
    );
  }

  const sabores = db
    .prepare<[number], { sabor_id: number; fracao: number }>(
      "SELECT sabor_id, fracao FROM item_sabores WHERE comanda_item_id = ?",
    )
    .all(itemId);
  for (const sabor of sabores) {
    somar(
      db
        .prepare<[number, number], ConsumoRow>(
          `SELECT insumo_id, quantidade * ? AS quantidade FROM ficha_tecnica WHERE entidade_tipo = 'sabor' AND entidade_id = ?`,
        )
        .all(sabor.fracao * item.quantidade, sabor.sabor_id),
    );
  }

  const adicionais = db
    .prepare<[number], { adicional_id: number; quantidade: number }>(
      "SELECT adicional_id, quantidade FROM item_adicionais WHERE comanda_item_id = ?",
    )
    .all(itemId);
  for (const adicional of adicionais) {
    somar(
      db
        .prepare<[number, number], ConsumoRow>(
          `SELECT insumo_id, quantidade * ? AS quantidade FROM ficha_tecnica WHERE entidade_tipo = 'adicional' AND entidade_id = ?`,
        )
        .all(adicional.quantidade, adicional.adicional_id),
    );
  }

  return consumos;
}

/** Baixa automática de estoque (seção 5.7) ao lançar o item na comanda — sem ficha técnica cadastrada, não faz nada. */
export function baixarEstoquePorItem(db: Database.Database, itemId: number, usuarioId: number): void {
  const consumos = calcularConsumosDoItem(db, itemId);
  for (const [insumoId, quantidade] of consumos) {
    if (quantidade <= 0) continue;
    registrarMovimentoEstoque(db, {
      insumoId,
      tipo: "venda",
      quantidade: -quantidade,
      comandaItemId: itemId,
      usuarioId,
      observacao: null,
      custoTotalCentavos: undefined,
    });
  }
}

/** Devolve ao estoque o que a venda baixou — chamado no cancelamento do item. */
export function estornarEstoquePorItem(db: Database.Database, itemId: number, usuarioId: number): void {
  const consumos = calcularConsumosDoItem(db, itemId);
  for (const [insumoId, quantidade] of consumos) {
    if (quantidade <= 0) continue;
    const custoOriginal = db.prepare<[number, number], { custo: number }>(
      `SELECT COALESCE(SUM(custo_total_centavos), 0) AS custo
       FROM movimento_estoque
       WHERE comanda_item_id = ? AND insumo_id = ? AND tipo = 'venda'`,
    ).get(itemId, insumoId)?.custo ?? 0;
    registrarMovimentoEstoque(db, {
      insumoId,
      tipo: "estorno",
      quantidade,
      comandaItemId: itemId,
      usuarioId,
      observacao: null,
      custoTotalCentavos: -custoOriginal,
    });
  }
}

/**
 * Status de todos os insumos ativos, já com o nível de alerta calculado
 * considerando o ritmo de venda nas últimas `janelaHoras` (seção 6, "alerta
 * de insumo prestes a acabar considerando o ritmo de venda do dia").
 */
export function statusDosInsumos(db: Database.Database, janelaHoras: number = JANELA_HORAS_PADRAO): StatusInsumo[] {
  const desde = new Date(Date.now() - janelaHoras * 3_600_000).toISOString();
  const insumos = db
    .prepare<[], InsumoRow>(
      `SELECT id, nome, unidade, estoque_atual, estoque_minimo, ativo,
              categoria, produto_id, custo_medio_millicentavos
       FROM insumos WHERE deleted_at IS NULL AND ativo = 1 ORDER BY categoria, nome`,
    )
    .all();

  const consumoStmt = db.prepare<[number, string], { consumo: number }>(
    "SELECT COALESCE(SUM(-quantidade), 0) AS consumo FROM movimento_estoque WHERE insumo_id = ? AND tipo = 'venda' AND created_at >= ?",
  );

  return insumos.map((row) => {
    const consumoNaJanela = consumoStmt.get(row.id, desde)?.consumo ?? 0;
    const insumo = mapInsumo(row);
    const nivel = calcularNivelEstoque({
      estoqueAtual: insumo.estoqueAtual,
      estoqueMinimo: insumo.estoqueMinimo,
      consumoNaJanela,
      janelaHoras,
    });
    return { ...insumo, nivel, consumoNaJanela };
  });
}

/** Garante vínculo 1:1 para produtos da categoria Bebidas e consumo de uma unidade por venda. */
export function sincronizarBebidasDoCardapio(db: Database.Database): void {
  const bebidas = db
    .prepare<[], { id: number; nome: string }>(
      `SELECT p.id, p.nome
       FROM produtos p
       JOIN categorias c ON c.id = p.categoria_id
       WHERE lower(c.nome) LIKE '%bebid%' AND p.deleted_at IS NULL`,
    )
    .all();

  const criar = db.prepare(
    `INSERT INTO insumos (nome, unidade, estoque_atual, estoque_minimo, categoria, produto_id)
     VALUES (?, 'un', 0, 0, 'bebida', ?)`,
  );
  const buscar = db.prepare<[number], { id: number }>("SELECT id FROM insumos WHERE produto_id = ?");
  const vincular = db.prepare(
    `INSERT OR IGNORE INTO ficha_tecnica (entidade_tipo, entidade_id, insumo_id, quantidade)
     VALUES ('produto', ?, ?, 1)`,
  );

  const executar = db.transaction(() => {
    for (const bebida of bebidas) {
      let insumo = buscar.get(bebida.id);
      if (!insumo) {
        const info = criar.run(bebida.nome, bebida.id);
        insumo = { id: Number(info.lastInsertRowid) };
      }
      vincular.run(bebida.id, insumo.id);
    }
  });
  executar();
}

export function listarMovimentosEstoque(
  db: Database.Database,
  filtros: { categoria?: CategoriaInsumo; dataInicio?: string; dataFim?: string; limite?: number } = {},
): MovimentoEstoqueRelatorio[] {
  const limite = Math.max(1, Math.min(filtros.limite ?? 500, 2000));
  interface Row {
    id: number; insumo_id: number; insumo_nome: string; categoria: CategoriaInsumo; unidade: UnidadeInsumo;
    tipo: TipoMovimentoEstoque; quantidade: number; saldo_apos: number; custo_total_centavos: number;
    observacao: string | null; usuario_nome: string | null; created_at: string;
  }
  const rows = db.prepare<[], Row>(
    `SELECT me.id, me.insumo_id, i.nome AS insumo_nome, i.categoria, i.unidade,
            me.tipo, me.quantidade, me.saldo_apos, me.custo_total_centavos,
            me.observacao, u.nome AS usuario_nome, me.created_at
     FROM movimento_estoque me
     JOIN insumos i ON i.id = me.insumo_id
     LEFT JOIN usuarios u ON u.id = me.usuario_id
     ORDER BY me.id DESC`,
  ).all();

  return rows
    .filter((row) => !filtros.categoria || row.categoria === filtros.categoria)
    .filter((row) => !filtros.dataInicio || row.created_at.slice(0, 10) >= filtros.dataInicio)
    .filter((row) => !filtros.dataFim || row.created_at.slice(0, 10) <= filtros.dataFim)
    .slice(0, limite)
    .map((row) => ({
      id: row.id, insumoId: row.insumo_id, insumoNome: row.insumo_nome, categoria: row.categoria,
      unidade: row.unidade, tipo: row.tipo, quantidade: row.quantidade, saldoApos: row.saldo_apos,
      custoTotalCentavos: row.custo_total_centavos, observacao: row.observacao,
      usuarioNome: row.usuario_nome, dataIso: row.created_at,
    }));
}

export function relatorioBebidasEstoque(
  db: Database.Database,
  dataInicio?: string,
  dataFim?: string,
): RelatorioBebidaEstoque[] {
  sincronizarBebidasDoCardapio(db);
  const bebidas = db.prepare<[], InsumoRow>(
    `SELECT id, nome, unidade, estoque_atual, estoque_minimo, ativo,
            categoria, produto_id, custo_medio_millicentavos
     FROM insumos
     WHERE categoria = 'bebida' AND produto_id IS NOT NULL AND deleted_at IS NULL
     ORDER BY nome`,
  ).all();
  const movimentos = listarMovimentosEstoque(db, { categoria: "bebida", dataInicio, dataFim, limite: 2000 });

  return bebidas.map((bebida) => {
    const doItem = movimentos.filter((movimento) => movimento.insumoId === bebida.id);
    const entradas = doItem.filter((m) => m.tipo === "compra").reduce((s, m) => s + m.quantidade, 0);
    const saidas = doItem.filter((m) => m.tipo === "venda").reduce((s, m) => s + Math.abs(m.quantidade), 0) -
      doItem.filter((m) => m.tipo === "estorno").reduce((s, m) => s + m.quantidade, 0);
    const ultimaEntradaIso = doItem.find((m) => m.tipo === "compra")?.dataIso ?? null;
    const custoMedioUnitarioCentavos = Math.round(bebida.custo_medio_millicentavos / 1000);
    return {
      produtoId: bebida.produto_id!, insumoId: bebida.id, nome: bebida.nome,
      estoqueAtual: bebida.estoque_atual, estoqueMinimo: bebida.estoque_minimo,
      entradas, saidas, custoMedioUnitarioCentavos,
      valorEmEstoqueCentavos: Math.round((bebida.estoque_atual * bebida.custo_medio_millicentavos) / 1000),
      ultimaEntradaIso,
    };
  });
}

export function listarAlertasEstoque(db: Database.Database): AlertaEstoqueBaixo[] {
  return statusDosInsumos(db)
    // Bebida recém-sincronizada começa zerada, mas só vira alerta depois da
    // primeira entrada: evita oito alertas falsos antes do estoque inicial.
    .filter((insumo) => {
      if (insumo.categoria !== "bebida" || insumo.produtoId == null) return true;
      return db.prepare<[number], { existe: number }>(
        "SELECT EXISTS(SELECT 1 FROM movimento_estoque WHERE insumo_id = ?) AS existe",
      ).get(insumo.id)?.existe === 1;
    })
    .filter((insumo) => insumo.nivel !== "ok")
    .map((insumo) => ({
      insumoId: insumo.id,
      insumoNome: insumo.nome,
      unidade: insumo.unidade,
      estoqueAtual: insumo.estoqueAtual,
      estoqueMinimo: insumo.estoqueMinimo,
      nivel: insumo.nivel,
    }));
}
