/**
 * Gera o "BR Code" do Pix (payload EMV estático do Banco Central) pra virar
 * QR code no cupom — sem depender de internet nem de API de nenhum banco,
 * é só um formato de texto com checksum. Segue o Manual de Padrões para
 * Iniciação do Pix: campos TLV (ID + tamanho + valor) terminados no CRC16.
 */

function tlv(id: string, valor: string): string {
  const tamanho = valor.length.toString().padStart(2, "0");
  return `${id}${tamanho}${valor}`;
}

/** CRC-16/CCITT-FALSE (init 0xFFFF, poly 0x1021) — variante exigida pelo Pix, não é a mesma do XMODEM. */
export function crc16(texto: string): string {
  let crc = 0xffff;
  for (let indice = 0; indice < texto.length; indice += 1) {
    crc ^= texto.charCodeAt(indice) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

// Marcas diacríticas combinantes (̀-ͯ) que sobram de normalize("NFD") — removidas pra ficar ASCII puro.
const MARCAS_DIACRITICAS = new RegExp(String.fromCharCode(0x5b, 0x0300, 0x2d, 0x036f, 0x5d), "g");

function normalizarCampo(texto: string, tamanhoMaximo: number): string {
  const semAcento = texto.normalize("NFD").replace(MARCAS_DIACRITICAS, "");
  return semAcento.toUpperCase().slice(0, tamanhoMaximo);
}

export interface PixBRCodeInput {
  chave: string;
  nomeRecebedor: string;
  cidade: string;
  /** Se omitido, quem paga digita o valor no app do banco. */
  valorCentavos?: number;
  /** Identificador da transação (txid) — "***" é o valor padrão quando não há controle de referência. */
  identificador?: string;
}

export function montarPixBRCode(input: PixBRCodeInput): string {
  const nome = normalizarCampo(input.nomeRecebedor, 25) || "PIZZARIA CASTELINHO";
  const cidade = normalizarCampo(input.cidade, 15) || "CIDADE";
  const identificador = (input.identificador ?? "***").slice(0, 25);

  const informacoesContaPix = tlv("00", "br.gov.bcb.pix") + tlv("01", input.chave);
  const valor = input.valorCentavos != null ? tlv("54", (input.valorCentavos / 100).toFixed(2)) : "";

  const payload =
    tlv("00", "01") + // Payload Format Indicator
    tlv("01", "11") + // Point of Initiation Method (estático)
    tlv("26", informacoesContaPix) + // Merchant Account Information — Pix
    tlv("52", "0000") + // Merchant Category Code (não especificado)
    tlv("53", "986") + // Moeda: BRL
    valor + // Valor da transação (opcional)
    tlv("58", "BR") + // País
    tlv("59", nome) + // Nome do recebedor
    tlv("60", cidade) + // Cidade do recebedor
    tlv("62", tlv("05", identificador)) + // Additional Data Field: txid
    "6304"; // ID+tamanho do CRC, valor calculado sobre a string até aqui

  return payload + crc16(payload);
}
