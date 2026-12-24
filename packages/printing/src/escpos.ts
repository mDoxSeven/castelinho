const ESC = 0x1b;
const GS = 0x1d;

export type Alinhamento = "esquerda" | "centro" | "direita";

/**
 * Bytes de comando ESC/POS puros — sem depender de driver do Windows nem de
 * módulo nativo (seção 3). Texto é enviado em Latin-1: a maioria das
 * impressoras térmicas baratas usa uma codepage (CP850/860) próxima o
 * bastante de ISO-8859-1 para acentos do português saírem legíveis; suporte
 * a codepage específica por modelo fica para quando testarmos hardware real
 * (docs/HARDWARE.md, Fase 10).
 */
export class EscPosBuilder {
  private emNegrito = false;
  private partes: Buffer[] = [Buffer.from([ESC, 0x40])];

  texto(linha: string): this {
    if (!this.emNegrito) this.negrito(true);
    this.partes.push(Buffer.from(`${linha}\n`, "latin1"));
    return this;
  }

  negrito(ligado: boolean): this {
    this.emNegrito = ligado;
    this.partes.push(Buffer.from([ESC, 0x45, ligado ? 1 : 0]));
    return this;
  }

  tamanhoDuplo(ligado: boolean): this {
    this.partes.push(Buffer.from([GS, 0x21, ligado ? 0x11 : 0x00]));
    return this;
  }

  alinhar(modo: Alinhamento): this {
    const valor = modo === "centro" ? 1 : modo === "direita" ? 2 : 0;
    this.partes.push(Buffer.from([ESC, 0x61, valor]));
    return this;
  }

  linhaSeparadora(largura = 32): this {
    return this.texto("-".repeat(largura));
  }

  pular(linhas = 1): this {
    this.partes.push(Buffer.from("\n".repeat(linhas), "latin1"));
    return this;
  }

  /** Imagem monocromática em uma linha própria, no tamanho original (GS v 0). */
  imagemRaster(larguraEmBytes: number, altura: number, pontos: Buffer): this {
    if (!Number.isInteger(larguraEmBytes) || larguraEmBytes < 1 || larguraEmBytes > 0xffff ||
        !Number.isInteger(altura) || altura < 1 || altura > 0xffff ||
        pontos.length !== larguraEmBytes * altura) {
      throw new Error("Dimensões inválidas para a imagem de impressão.");
    }
    const comando = Buffer.from([GS, 0x76, 0x30, 0, 0, 0, 0, 0]);
    comando.writeUInt16LE(larguraEmBytes, 4);
    comando.writeUInt16LE(altura, 6);
    this.partes.push(comando, pontos);
    return this;
  }

  /** Corte parcial (GS V 1) — a maioria das térmicas de bobina aceita; corte total seria `GS V 0`. */
  cortar(): this {
    this.partes.push(Buffer.from([GS, 0x56, 1]));
    return this;
  }

  /** Pulso pra abrir a gaveta de dinheiro conectada na impressora (seção 6.6/7.1). */
  abrirGaveta(): this {
    this.partes.push(Buffer.from([ESC, 0x70, 0, 25, 250]));
    return this;
  }

  /**
   * QR code nativo (função `GS ( k` do padrão Epson, suportada pela grande
   * maioria das térmicas — usada pro Pix do cupom, seção 6.6/7.1). Quatro
   * sub-comandos: escolher o modelo, o tamanho do módulo, o nível de
   * correção de erro e por fim gravar+imprimir os dados.
   */
  qrCode(dados: string, tamanhoModulo = 6): this {
    const bytesDados = Buffer.from(dados, "utf8");

    // Modelo 2 (o mais compatível)
    this.partes.push(Buffer.from([GS, 0x28, 0x6b, 0x04, 0x00, 0x31, 0x41, 0x32, 0x00]));
    // Tamanho do módulo (1-16 pontos por módulo)
    this.partes.push(Buffer.from([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x43, tamanhoModulo]));
    // Correção de erro nível M (~15%)
    this.partes.push(Buffer.from([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x45, 0x31]));

    // Grava os dados: tamanho do comando = dados + 3 bytes de cabeçalho (cn, fn, m)
    const tamanhoComando = bytesDados.length + 3;
    this.partes.push(
      Buffer.from([
        GS,
        0x28,
        0x6b,
        tamanhoComando & 0xff,
        (tamanhoComando >> 8) & 0xff,
        0x31,
        0x50,
        0x30,
      ]),
    );
    this.partes.push(bytesDados);

    // Imprime o símbolo gravado
    this.partes.push(Buffer.from([GS, 0x28, 0x6b, 0x03, 0x00, 0x31, 0x51, 0x30]));
    return this;
  }

  build(): Buffer {
    return Buffer.concat(this.partes);
  }
}

/** Linha "rótulo ........ valor" alinhada à largura da bobina (32 col = 58mm, 48 col = 80mm). */
export function linhaDuasColunas(esquerda: string, direita: string, largura: number): string {
  const espacoDisponivel = largura - direita.length;
  if (espacoDisponivel <= esquerda.length) {
    const cortada = esquerda.slice(0, Math.max(espacoDisponivel - 1, 0));
    return `${cortada} ${direita}`;
  }
  return esquerda + " ".repeat(espacoDisponivel - esquerda.length) + direita;
}
