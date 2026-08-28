import type Database from "better-sqlite3";
import type {
  AceitarPedidoSugeridoResultado,
  ItemSugeridoInput,
  NovoPedidoSugeridoInput,
  PedidoSugerido,
  StatusPedidoSugerido,
} from "@castelinho/shared";
import { buscarMesaPorId } from "./mesas";
import { registrarEvento } from "./eventos";
import {
  abrirComanda,
  adicionarItemPizza,
  adicionarItemProduto,
  buscarComandaAbertaPorMesa,
  calcularPrecoPreviewPizza,
  calcularPrecoPreviewProduto,
} from "./comandas";

const MAX_ITENS_POR_PEDIDO = 30;
const MAX_QUANTIDADE_ITEM = 50;

interface PedidoSugeridoRow {
  id: number;
  mesa_id: number;
  mesa_numero: number | null;
  itens_json: string;
  total_estimado_centavos: number;
  status: StatusPedidoSugerido;
  created_at: string;
  respondido_em: string | null;
}

const SELECT_PEDIDO = `
  SELECT p.id, p.mesa_id, m.numero AS mesa_numero, p.itens_json, p.total_estimado_centavos,
         p.status, p.created_at, p.respondido_em
  FROM pedidos_sugeridos p
  LEFT JOIN mesas m ON m.id = p.mesa_id
`;

function mapPedido(row: PedidoSugeridoRow): PedidoSugerido {
  return {
    id: row.id,
    mesaId: row.mesa_id,
    mesaNumero: row.mesa_numero,
    itens: JSON.parse(row.itens_json) as ItemSugeridoInput[],
    totalEstimadoCentavos: row.total_estimado_centavos,
    status: row.status,
    criadoEm: row.created_at,
    respondidoEm: row.respondido_em,
  };
}

/** Valida a montagem e calcula o preço de referência — o preço de verdade é recalculado de novo no aceite. */
function calcularTotalEstimado(db: Database.Database, itens: ItemSugeridoInput[]): number {
  if (itens.length === 0) throw new Error("O pedido está vazio.");
  if (itens.length > MAX_ITENS_POR_PEDIDO) throw new Error("Pedido com itens demais — chame a equipe.");

  let total = 0;
  for (const item of itens) {
    if (item.tipo === "pizza") {
      if (item.saborIds.length === 0 || item.saborIds.length > 4) {
        throw new Error("Pizza precisa ter de 1 a 4 sabores.");
      }
      total += calcularPrecoPreviewPizza(db, item);
    } else {
      const quantidade = item.quantidade ?? 1;
      if (!Number.isInteger(quantidade) || quantidade <= 0 || quantidade > MAX_QUANTIDADE_ITEM) {
        throw new Error("Quantidade inválida.");
      }
      total += calcularPrecoPreviewProduto(db, item) * quantidade;
    }
  }
  return total;
}

/** Cliente confirma o carrinho no celular — fica pendente até o caixa aceitar (seção "QR de mesa" / pedido via QR). */
export function criarPedidoSugerido(db: Database.Database, input: NovoPedidoSugeridoInput): PedidoSugerido {
  const mesa = buscarMesaPorId(db, input.mesaId);
  if (!mesa) throw new Error("Mesa não encontrada.");

  const totalEstimadoCentavos = calcularTotalEstimado(db, input.itens);

  const info = db
    .prepare(
      `INSERT INTO pedidos_sugeridos (mesa_id, itens_json, total_estimado_centavos)
       VALUES (@mesaId, @itensJson, @totalEstimadoCentavos)`,
    )
    .run({
      mesaId: input.mesaId,
      itensJson: JSON.stringify(input.itens),
      totalEstimadoCentavos,
    });
  const id = Number(info.lastInsertRowid);

  registrarEvento(db, "pedido_sugerido.criado", { pedidoId: id, mesaId: input.mesaId, totalEstimadoCentavos }, null);

  return buscarPedidoSugeridoPorId(db, id)!;
}

export function buscarPedidoSugeridoPorId(db: Database.Database, id: number): PedidoSugerido | null {
  const row = db.prepare<[number], PedidoSugeridoRow>(`${SELECT_PEDIDO} WHERE p.id = ?`).get(id);
  return row ? mapPedido(row) : null;
}

/** Fila que o caixa vê — mais recente por último, como uma fila de chegada normal. */
export function listarPedidosSugeridosPendentes(db: Database.Database): PedidoSugerido[] {
  const rows = db
    .prepare<[], PedidoSugeridoRow>(`${SELECT_PEDIDO} WHERE p.status = 'pendente' ORDER BY p.created_at ASC`)
    .all();
  return rows.map(mapPedido);
}

/**
 * Aceitar: abre (ou reaproveita) a comanda da mesa e lança cada item pelas
 * MESMAS funções que o caixa usa (`adicionarItemPizza`/`adicionarItemProduto`)
 * — preço, validação e disponibilidade são conferidos de novo aqui, nunca
 * confiando no total estimado que o cliente viu no celular.
 */
export function aceitarPedidoSugerido(
  db: Database.Database,
  pedidoId: number,
  usuarioId: number,
): AceitarPedidoSugeridoResultado {
  const pedido = buscarPedidoSugeridoPorId(db, pedidoId);
  if (!pedido) throw new Error("Pedido não encontrado.");
  if (pedido.status !== "pendente") throw new Error("Esse pedido já foi respondido.");

  const aceitar = db.transaction((): AceitarPedidoSugeridoResultado => {
    let comanda = buscarComandaAbertaPorMesa(db, pedido.mesaId);
    if (!comanda) {
      comanda = abrirComanda(db, { tipo: "mesa", mesaId: pedido.mesaId, usuarioAberturaId: usuarioId });
    }

    const itensCriados = pedido.itens.map((item) =>
      item.tipo === "pizza"
        ? adicionarItemPizza(db, { ...item, comandaId: comanda!.id, criadoPorUsuarioId: usuarioId })
        : adicionarItemProduto(db, { ...item, comandaId: comanda!.id, criadoPorUsuarioId: usuarioId }),
    );

    db.prepare(
      `UPDATE pedidos_sugeridos SET status = 'aceito', respondido_por_usuario_id = ?,
       respondido_em = strftime('%Y-%m-%dT%H:%M:%fZ','now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
       WHERE id = ?`,
    ).run(usuarioId, pedidoId);

    registrarEvento(db, "pedido_sugerido.aceito", { pedidoId, comandaId: comanda.id }, usuarioId);

    return { comandaId: comanda.id, itens: itensCriados };
  });

  return aceitar();
}

export function recusarPedidoSugerido(db: Database.Database, pedidoId: number, usuarioId: number): void {
  const pedido = buscarPedidoSugeridoPorId(db, pedidoId);
  if (!pedido) throw new Error("Pedido não encontrado.");
  if (pedido.status !== "pendente") throw new Error("Esse pedido já foi respondido.");

  db.prepare(
    `UPDATE pedidos_sugeridos SET status = 'recusado', respondido_por_usuario_id = ?,
     respondido_em = strftime('%Y-%m-%dT%H:%M:%fZ','now'), updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
     WHERE id = ?`,
  ).run(usuarioId, pedidoId);

  registrarEvento(db, "pedido_sugerido.recusado", { pedidoId }, usuarioId);
}
