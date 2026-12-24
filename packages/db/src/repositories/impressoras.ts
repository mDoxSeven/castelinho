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
  nome_windows: string | null;
  baud_rate: number;
  papel_mm: 58 | 80;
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
    nomeWindows: row.nome_windows,
    baudRate: row.baud_rate,
    papelMm: row.papel_mm,
    ativa: row.ativa === 1,
  };
}

const SELECT_IMPRESSORA =
  "SELECT id, destino, nome, metodo_envio AS tipo_conexao, host, porta, caminho_serial, nome_windows, baud_rate, papel_mm, ativa FROM impressoras";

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
  if (!["cozinha","bar","caixa","entrega"].includes(input.destino)) throw new Error("Destino de impressão inválido.");
  if (!input.nome?.trim()) throw new Error("Informe o nome da impressora.");
  if (input.tipoConexao === "windows" && !input.nomeWindows?.trim()) throw new Error("Selecione uma impressora instalada no Windows.");
  if (input.tipoConexao === "windows" && input.papelMm != null && ![58,80].includes(input.papelMm)) throw new Error("Escolha papel de 58 ou 80 mm.");
  if (input.tipoConexao === "serial" && !/^(COM\d+|\/dev\/.+)$/i.test(input.caminhoSerial)) throw new Error("Informe uma porta válida, como COM4.");
  if (input.tipoConexao === "serial" && input.baudRate != null && ![1200,2400,4800,9600,19200,38400,57600,115200,230400].includes(input.baudRate)) throw new Error("Velocidade serial inválida.");
  if (input.tipoConexao === "rede" && (!input.host?.trim() || !Number.isInteger(input.porta) || input.porta<1 || input.porta>65535)) throw new Error("Informe IP e porta válidos.");
  const params = {
    destino: input.destino,
    nome: input.nome,
    tipoConexao: input.tipoConexao === "windows" ? "rede" : input.tipoConexao,
    metodoEnvio: input.tipoConexao,
    host: input.tipoConexao === "rede" ? input.host : null,
    porta: input.tipoConexao === "rede" ? input.porta : null,
    caminhoSerial: input.tipoConexao === "serial" ? input.caminhoSerial : null,
    nomeWindows: input.tipoConexao === "windows" ? input.nomeWindows.trim() : null,
    baudRate: input.tipoConexao === "serial" ? input.baudRate ?? 9600 : 9600,
    papelMm: input.tipoConexao === "windows" ? input.papelMm ?? 80 : 80,
  };
  db.prepare(
    `INSERT INTO impressoras (destino, nome, tipo_conexao, metodo_envio, host, porta, caminho_serial, nome_windows, baud_rate, papel_mm, ativa)
     VALUES (@destino, @nome, @tipoConexao, @metodoEnvio, @host, @porta, @caminhoSerial, @nomeWindows, @baudRate, @papelMm, 1)
     ON CONFLICT(destino) DO UPDATE SET
       nome = @nome, tipo_conexao = @tipoConexao, host = @host, porta = @porta,
       caminho_serial = @caminhoSerial, nome_windows = @nomeWindows, metodo_envio = @metodoEnvio, baud_rate = @baudRate, papel_mm = @papelMm, ativa = 1,
       updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')`,
  ).run(params);
  return buscarImpressoraPorDestino(db, input.destino)!;
}
