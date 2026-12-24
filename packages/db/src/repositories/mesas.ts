import type Database from "better-sqlite3";
import type { Mesa, MesaStatus } from "@castelinho/shared";
import {registrarAuditoria,registrarEvento} from './eventos';

interface MesaRow {
  id: number;
  numero: number;
  nome: string | null;
  capacidade: number;
  status: MesaStatus;
}

function mapMesa(row: MesaRow): Mesa {
  return {
    id: row.id,
    numero: row.numero,
    nome: row.nome,
    capacidade: row.capacidade,
    status: row.status,
  };
}

export function listarMesas(db: Database.Database): Mesa[] {
  const rows = db
    .prepare<[], MesaRow>(
      `SELECT id, numero, nome, capacidade, status
       FROM mesas
       WHERE deleted_at IS NULL
       ORDER BY numero ASC`,
    )
    .all();
  return rows.map(mapMesa);
}

export function buscarMesaPorId(db: Database.Database, id: number): Mesa | null {
  const row = db
    .prepare<[number], MesaRow>(
      `SELECT id, numero, nome, capacidade, status FROM mesas WHERE id = ? AND deleted_at IS NULL`,
    )
    .get(id);
  return row ? mapMesa(row) : null;
}

/** Libera o lugar sem apagar consumo ou registrar um pagamento fictício. */
export function liberarMesa(db: Database.Database, mesaId: number, usuarioId: number, comandaEsperadaId: number | null): {mesa: Mesa; comandaBalcaoId: number | null} {
  if(!Number.isInteger(mesaId)||mesaId<=0)throw new Error('Mesa inválida.');
  if(comandaEsperadaId!==null&&(!Number.isInteger(comandaEsperadaId)||comandaEsperadaId<=0))throw new Error('Comanda inválida.');
  return db.transaction(()=>{
    const mesa=buscarMesaPorId(db,mesaId);if(!mesa)throw new Error('Mesa não encontrada.');
    const abertas=db.prepare<[number],{id:number}>("SELECT id FROM comandas WHERE mesa_id=? AND status='aberta' AND deleted_at IS NULL").all(mesaId);
    if(abertas.length>1)throw new Error('A mesa tem mais de uma comanda aberta. Confira as comandas antes de liberar.');
    const comanda=abertas[0];let comandaBalcaoId:number|null=null;
    if((comanda?.id??null)!==comandaEsperadaId)throw new Error('A comanda da mesa mudou. Atualize o mapa e confira antes de liberar.');
    if(comanda){
      const ativos=db.prepare<[number],{n:number}>("SELECT COUNT(*) AS n FROM comanda_itens WHERE comanda_id=? AND cancelado_em IS NULL").get(comanda.id)!.n;
      const pagamentos=db.prepare<[number],{n:number}>("SELECT COUNT(*) AS n FROM pagamentos WHERE comanda_id=?").get(comanda.id)!.n;
      if(ativos>0||pagamentos>0){
        db.prepare("UPDATE comandas SET tipo='balcao',mesa_id=NULL,observacoes=COALESCE(observacoes||char(10),'')||?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").run(`Mesa ${mesa.numero} liberada; comanda mantida no balcão.`,comanda.id);
        comandaBalcaoId=comanda.id;
      }else db.prepare("UPDATE comandas SET status='fechada',fechada_em=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").run(comanda.id);
    }
    db.prepare("UPDATE mesas SET status='livre',updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").run(mesaId);
    const detalhes={mesaId,numero:mesa.numero,comandaId:comanda?.id??null,comandaBalcaoId};
    registrarEvento(db,'mesa.liberada',detalhes,usuarioId);
    registrarAuditoria(db,{usuarioId,acao:'liberar_mesa',entidade:'mesa',entidadeId:mesaId,detalhes});
    return {mesa:buscarMesaPorId(db,mesaId)!,comandaBalcaoId};
  })();
}
