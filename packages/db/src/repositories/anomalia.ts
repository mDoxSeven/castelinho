import type Database from "better-sqlite3";
import { detectarAnomaliasPorOperador, type OcorrenciaOperador } from "@castelinho/core";
import type { AnomaliaOperacional } from "@castelinho/shared";

function nomeDoUsuario(db: Database.Database, usuarioId: number): string {
  return (
    db.prepare<[number], { nome: string }>("SELECT nome FROM usuarios WHERE id = ?").get(usuarioId)?.nome ??
    "Desconhecido"
  );
}

function detectarPara(
  db: Database.Database,
  tipo: AnomaliaOperacional["tipo"],
  ocorrencias: OcorrenciaOperador[],
): AnomaliaOperacional[] {
  return detectarAnomaliasPorOperador(ocorrencias).map((anomalia) => ({
    usuarioId: anomalia.usuarioId,
    usuarioNome: nomeDoUsuario(db, anomalia.usuarioId),
    tipo,
    contagem: anomalia.contagem,
    mediaDosOutros: Math.round(anomalia.mediaDosOutros * 10) / 10,
  }));
}

/**
 * Detecção de anomalia operacional (seção 6, item 8): cancelamentos,
 * descontos e sangrias de HOJE, por operador — comparado com os outros
 * operadores que também tiveram atividade hoje. "Reabertura de comanda"
 * (citada no enunciado) não existe como operação no sistema — uma vez
 * fechada, a comanda não reabre — então não há o que detectar ali.
 */
export function listarAnomaliasOperacionais(db: Database.Database): AnomaliaOperacional[] {
  const cancelamentos = db
    .prepare<[], { usuario_id: number }>(
      `SELECT cancelado_por_usuario_id AS usuario_id
       FROM comanda_itens
       WHERE cancelado_em IS NOT NULL AND cancelado_por_usuario_id IS NOT NULL
         AND date(cancelado_em) = date('now')`,
    )
    .all()
    .map((row) => ({ usuarioId: row.usuario_id }));

  const descontos = db
    .prepare<[], { usuario_id: number }>(
      `SELECT usuario_id FROM auditoria
       WHERE acao = 'aplicar_desconto' AND usuario_id IS NOT NULL AND date(created_at) = date('now')`,
    )
    .all()
    .map((row) => ({ usuarioId: row.usuario_id }));

  const sangrias = db
    .prepare<[], { usuario_id: number }>(
      `SELECT usuario_id FROM caixa_movimentos
       WHERE tipo = 'sangria' AND usuario_id IS NOT NULL AND date(created_at) = date('now')`,
    )
    .all()
    .map((row) => ({ usuarioId: row.usuario_id }));

  return [
    ...detectarPara(db, "cancelamento", cancelamentos),
    ...detectarPara(db, "desconto", descontos),
    ...detectarPara(db, "sangria", sangrias),
  ];
}
