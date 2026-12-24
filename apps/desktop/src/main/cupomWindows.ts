import QRCode from "qrcode";

const escapar = (s: string) => s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");

/** Renderiza exclusivamente os comandos emitidos pelo nosso EscPosBuilder para o driver gráfico do Windows. */
export async function cupomParaHtml(dados: Buffer, papelMm: 58 | 80 = 80): Promise<string> {
  const partes: string[] = [];
  let alinhamento = "left", negrito = false, duplo = false, qr = "";
  let texto: number[] = [];
  const descarregar = () => {
    if (!texto.length) return;
    partes.push(`<div style="text-align:${alinhamento};font-weight:${negrito?700:400};font-size:${duplo?"1.55em":"1em"}">${escapar(Buffer.from(texto).toString("latin1"))}</div>`);
    texto = [];
  };
  for (let i=0;i<dados.length;) {
    const b = dados[i]!;
    if (b !== 0x1b && b !== 0x1d) { texto.push(b); i++; continue; }
    descarregar();
    const cmd = dados[i+1];
    if (cmd == null || ((cmd===0x61||cmd===0x45||cmd===0x21||cmd===0x56)&&i+3>dados.length) || (cmd===0x70&&i+5>dados.length)) throw new Error("Comando do cupom incompleto.");
    if (b===0x1b && cmd===0x40) { alinhamento="left";negrito=false;duplo=false;i+=2;continue; }
    if (b===0x1b && cmd===0x61) { alinhamento=["left","center","right"][dados[i+2]??0] ?? "left";i+=3;continue; }
    if (b===0x1b && cmd===0x45) { negrito=dados[i+2]!==0;i+=3;continue; }
    if (b===0x1d && cmd===0x21) { duplo=dados[i+2]!==0;i+=3;continue; }
    if (b===0x1d && cmd===0x56) { i+=3;continue; } // O driver controla guilhotina e gaveta.
    if (b===0x1b && cmd===0x70) { i+=5;continue; }
    if (b===0x1d && cmd===0x76 && dados[i+2]===0x30) {
      if (i+8>dados.length) throw new Error("Imagem do cupom incompleta.");
      const bytes=dados.readUInt16LE(i+4), altura=dados.readUInt16LE(i+6), largura=bytes*8;
      if (!bytes || !altura || bytes*altura>dados.length-i-8) throw new Error("Imagem do cupom inválida.");
      const caminhos: string[] = [];
      for (let y=0;y<altura;y++) for (let x=0;x<largura;) {
        const aceso=(px:number) => (dados[i+8+y*bytes+(px>>3)]! & (0x80>>(px%8)))!==0;
        if (!aceso(x)) {x++;continue;}
        const inicio=x;while(x<largura && aceso(x)) x++;
        caminhos.push(`M${inicio} ${y}h${x-inicio}v1H${inicio}z`);
      }
      partes.push(`<div style="text-align:${alinhamento}"><svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largura} ${altura}" style="width:${largura/8}mm;max-width:100%;height:auto"><path d="${caminhos.join("")}"/></svg></div>`);
      i+=8+bytes*altura;continue;
    }
    if (b===0x1d && cmd===0x28 && dados[i+2]===0x6b) {
      if(i+5>dados.length) throw new Error("QR do cupom incompleto.");
      const len=dados.readUInt16LE(i+3);
      if(len<3 || i+5+len>dados.length) throw new Error("QR do cupom inválido.");
      if(dados[i+6]===0x50) qr=dados.subarray(i+8,i+5+len).toString("utf8");
      if(dados[i+6]===0x51 && qr) partes.push(`<div style="text-align:${alinhamento}"><img alt="QR Code" style="width:32mm;max-width:85%" src="${await QRCode.toDataURL(qr,{margin:2,width:256,errorCorrectionLevel:"M"})}"/></div>`);
      i+=5+len;continue;
    }
    throw new Error("O cupom contém um comando sem suporte no driver Windows.");
  }
  descarregar();
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'"><style>@page{margin:0}*{box-sizing:border-box}html,body{margin:0;padding:0}body{width:${papelMm}mm;padding:2mm;font-family:'Courier New',monospace;font-size:${papelMm===58?7.5:10.5}pt;color:#000;background:#fff}div{white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.2}svg,img{display:inline-block;break-inside:avoid}</style></head><body>${partes.join("")}</body></html>`;
}
