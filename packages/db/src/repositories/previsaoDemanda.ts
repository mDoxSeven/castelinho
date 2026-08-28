import type Database from "better-sqlite3";
import { preverDemandaPorSabor, type OcorrenciaSabor } from "@castelinho/core";
import type { PrevisaoSaborDemanda } from "@castelinho/shared";

function dataLocalIso(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, "0");
  const dia = String(data.getDate()).padStart(2, "0");
  return `${ano}-${mes}-${dia}`;
}

interface Row {
  sabor_id: number;
  created_at: string;
}

/**
 * Previsão de demanda e pré-produção (seção 6, item 6): olha o histórico de
 * pizzas vendidas no MESMO dia da semana e dentro de uma janela de horário
 * em volta de `agora`, e estima quantas unidades de cada sabor preparar.
 */
export function preverDemandaDoDia(
  db: Database.Database,
  agora: Date = new Date(),
  janelaHoras = 2,
  limite = 10,
): PrevisaoSaborDemanda[] {
  const rows = db
    .prepare<[], Row>(
      `SELECT isa.sabor_id, ci.created_at
       FROM comanda_itens ci
       JOIN item_sabores isa ON isa.comanda_item_id = ci.id
       JOIN comandas c ON c.id = ci.comanda_id
       WHERE ci.tipo = 'pizza' AND ci.cancelado_em IS NULL AND c.deleted_at IS NULL`,
    )
    .all();

  const diaSemanaAlvo = agora.getDay();
  const horaAlvo = agora.getHours();

  const ocorrencias: OcorrenciaSabor[] = rows
    .map((row) => ({ saborId: row.sabor_id, data: new Date(row.created_at) }))
    .filter(({ data }) => data.getDay() === diaSemanaAlvo && Math.abs(data.getHours() - horaAlvo) <= janelaHoras)
    .map(({ saborId, data }) => ({ saborId, dataIso: dataLocalIso(data) }));

  return preverDemandaPorSabor(ocorrencias)
    .slice(0, limite)
    .map((previsao): PrevisaoSaborDemanda | null => {
      const nome = db
        .prepare<[number], { nome: string }>("SELECT nome FROM sabores WHERE id = ?")
        .get(previsao.saborId)?.nome;
      if (!nome) return null;
      return {
        saborNome: nome,
        mediaPorDia: Math.round(previsao.mediaPorDia * 10) / 10,
        sugestaoPreparoUnidades: Math.ceil(previsao.mediaPorDia),
        diasComDados: previsao.diasComDados,
      };
    })
    .filter((previsao): previsao is PrevisaoSaborDemanda => previsao != null);
}
