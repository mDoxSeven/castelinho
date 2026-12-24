import { describe,it,expect } from "vitest";
import { EscPosBuilder } from "@castelinho/printing";
import { cupomParaHtml } from "./cupomWindows";

describe("Via gráfica para o driver da Daruma e outras impressoras Windows",()=>{
  it("preserva acentos, logo raster, QR e destaques sem tratar texto do cliente como HTML",async()=>{
    const dados=new EscPosBuilder().alinhar("centro").negrito(true).texto("CASTELINHO").negrito(false)
      .texto("Café com açúcar <img onerror='alert(1)'>").imagemRaster(1,1,Buffer.from([0xf0]))
      .qrCode("https://exemplo.invalid/mesa?numero=1").cortar().build();
    const html=await cupomParaHtml(dados,80);
    expect(html).toContain("Café com açúcar &lt;img");
    expect(html).not.toContain("<img onerror");
    expect(html).toContain("<svg");expect(html).toContain('alt="QR Code"');
    expect(html).toContain("data:image/png;base64,");expect(html).toContain("font-weight:700");
    expect(html).toContain("width:80mm");
  });
  it("recusa comandos truncados em vez de enviar um recibo incompleto",async()=>{
    await expect(cupomParaHtml(Buffer.from([0x1d,0x76,0x30]))).rejects.toThrow("incompleta");
    await expect(cupomParaHtml(Buffer.from([0x1d,0x28,0x6b,255,255]))).rejects.toThrow("inválido");
  });
});
