import type Database from "better-sqlite3";
import type { DestinoImpressora, Impressora, SalvarImpressoraInput, TipoConexaoImpressora } from "@castelinho/shared";

interface ImpressoraRow {
  id: number;
  destino: DestinoImpressora;
  nome: string;
  tipo_conexao: TipoConexaoImpressora;
  host: string | null;
  porta: number | null;
  caminho_serial: string | null;
  ativa: number;
}

function mapImpressora(row: ImpressoraRow): Impressora {
  return {
    id: row.id,
    destino: row.destino,
    nome: row.nome,
    tipoConexao: row.tipo_conexao,
    host: row.host,
    porta: row.porta,
    caminhoSerial: row.caminho_serial,
    ativa: row.ativa === 1,
  };
}

const SELECT_IMPRESSORA =
  "SELECT id, destino, nome, tipo_conexao, host, porta, caminho_serial, ativa FROM impressoras";

export function listarImpressoras(db: Database.Database): Impressora[] {
  const rows = db.prepare<[], ImpressoraRow>(`${SELECT_IMPRESSORA} ORDER BY destino ASC`).all();
  return rows.map(mapImpressora);
}

export function buscarImpressoraPorDestino(
  db: Database.Database,
  destino: DestinoImpressora,
): Impressora | null {
  const row = db
    .prepare<[string], ImpressoraRow>(`${SELECT_IMPRESSORA} WHERE destino = ? AND ativa = 1`)
    .get(destino);
  return row ? mapImpressora(row) : null;
}

/**
 * Uma impressora por destino (seção 7.1): salvar de novo no mesmo destino
 * substitui a configuração anterior. Ao trocar o tipo de conexão (rede ↔
 * serial/Bluetooth), zera os campos do tipo anterior — senão um host antigo
 * ficaria "fantasma" no banco e a fila de impressão poderia tentar os dois.
 */
export function salvarImpressora(db: Database.Database, input: SalvarImpressoraInput): Impressora {
  const params = {
    destino: input.destino,
    nome: input.nome,
    tipoConexao: input.tipoConexao,
    host: input.tipoConexao === "rede" ? input.host : null,
    porta: input.tipoConexao === "rede" ? input.porta : null,
    caminhoSerial: input.tipoConexao === "serial" ? input.caminhoSerial : null,
  };
  db.prepare(
    `INSERT INTO impressoras (destino, nome, tipo_conexao, host, porta, caminho_serial, ativa)
     VALUES (@destino, @nome, @tipoConexao, @host, @porta, @caminhoSerial, 1)
     ON CONFLICT(destino) DO UPDATE SET
       nome = @nome, tipo_conexao = @tipoConexao, host = @host, porta = @porta,
       caminho_serial = @caminhoSerial, ativa = 1,
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
  ).run(params);
  return buscarImpressoraPorDestino(db, input.destino)!;
}
