import { BrowserWindow } from "electron";
import type { ImpressoraWindows } from "@castelinho/shared";
import { cupomParaHtml } from "./cupomWindows";

function janelaImpressao(): BrowserWindow {
  return new BrowserWindow({show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false}});
}

export async function listarImpressorasWindows(): Promise<ImpressoraWindows[]> {
  const janela = janelaImpressao();
  try {
    const lista = await janela.webContents.getPrintersAsync();
    return lista.map(p => {
      const extras = p as typeof p & { isDefault?: boolean; status?: number };
      return {nome:p.name,descricao:p.displayName || p.description || p.name,padrao:extras.isDefault??false,status:extras.status??0};
    });
  } finally { janela.destroy(); }
}

export async function enviarParaImpressoraWindows(nome: string, dados: Buffer, papelMm: 58 | 80 = 80): Promise<{ok:boolean;erro?:string}> {
  const janela = janelaImpressao();
  try {
    const lista = await janela.webContents.getPrintersAsync();
    if(!lista.some(p=>p.name===nome)) throw new Error(`A impressora "${nome}" não está instalada neste Windows. Atualize a lista e selecione o nome correto.`);
    await janela.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(await cupomParaHtml(dados,papelMm)));
    await janela.webContents.executeJavaScript("document.fonts.ready.then(() => Promise.all(Array.from(document.images).map(i => i.decode())))");
    const altura = await janela.webContents.executeJavaScript("Math.ceil(document.body.scrollHeight / 96 * 25400) + 5000") as number;
    await new Promise<void>((resolve,reject) => {
      const timer=setTimeout(()=>reject(new Error("O Windows demorou a receber a impressão. Confira a fila antes de tentar outra via.")),30000);
      janela.webContents.print({silent:true,deviceName:nome,printBackground:true,color:false,margins:{marginType:"none"},pageSize:{width:papelMm*1000,height:Math.max(10000,Math.min(altura,1500000))}},(ok,motivo)=>{
        clearTimeout(timer);if(ok)resolve();else reject(new Error(motivo || "O driver recusou a impressão."));
      });
    });
    return {ok:true};
  } catch(erro) { return {ok:false,erro:erro instanceof Error?erro.message:String(erro)}; }
  finally { janela.destroy(); }
}
