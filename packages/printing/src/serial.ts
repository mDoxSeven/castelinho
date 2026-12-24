import { SerialPort } from "serialport";
import type { PortaSerialEncontrada } from "@castelinho/shared";
import type { EnvioResultado } from "./sender";
import { execFile } from "node:child_process";
import { promisify } from "node:util";

export function portasDoRegistro(saida: string): PortaSerialEncontrada[] {
  return [...new Set([...saida.matchAll(/REG_SZ\s+(COM\d+)/gi)].map(m=>m[1]!.toUpperCase()))]
    .sort((a,b)=>Number(a.slice(3))-Number(b.slice(3)))
    .map(caminho=>({caminho,fabricante:"Porta serial do Windows"}));
}

/**
 * Portas COM disponíveis (seção 7.1/7.4). Uma impressora Bluetooth pareada
 * pelo Windows aparece aqui como uma porta COM virtual — o pareamento em si
 * é feito no Bluetooth do Windows, não pelo Castelinho.
 */
export async function listarPortasSeriais(): Promise<PortaSerialEncontrada[]> {
  let erro: unknown;
  try {
    const portas = await SerialPort.list();
    if(portas.length || process.platform!=="win32") return portas.map((porta)=>({caminho:porta.path,fabricante:porta.manufacturer??porta.pnpId??null}));
  } catch(e) { erro=e; }
  if(process.platform==="win32") {
    try {
      const {stdout}=await promisify(execFile)("reg.exe",["query","HKLM\\HARDWARE\\DEVICEMAP\\SERIALCOMM"],{windowsHide:true,timeout:5000,encoding:"utf8"});
      return portasDoRegistro(stdout);
    } catch { /* Uma máquina sem portas pode não ter a chave SERIALCOMM. */ }
  }
  if(erro) throw new Error("Não foi possível detectar portas COM. Informe a porta manualmente ou selecione a impressora do Windows.");
  return [];
}

/**
 * Envia bytes ESC/POS por uma porta serial/COM (impressora Bluetooth pareada
 * no Windows ou impressora serial antiga — seção 7.1/7.4). Mesmo contrato do
 * envio por rede: nunca rejeita, dispositivo desligado ou porta ocupada é
 * cenário normal (seção 14), não exceção.
 */
export function enviarParaImpressoraSerial(caminho: string, dados: Buffer, timeoutMs = 5000, baudRate = 9600): Promise<EnvioResultado> {
  return new Promise((resolve) => {
    let finalizado = false;
    const port = new SerialPort({ path: caminho, baudRate, autoOpen: false });

    function finalizar(resultado: EnvioResultado): void {
      if (finalizado) return;
      finalizado = true;
      clearTimeout(timer);
      if (port.isOpen) {
        port.close(() => resolve(resultado));
      } else {
        resolve(resultado);
      }
    }

    const timer = setTimeout(
      () => finalizar({ ok: false, erro: `Tempo esgotado escrevendo na porta ${caminho}.` }),
      timeoutMs,
    );

    port.open((err) => {
      if (err) {
        finalizar({ ok: false, erro: `Não foi possível abrir a porta ${caminho}: ${err.message}` });
        return;
      }
      port.write(dados, (writeErr) => {
        if (writeErr) {
          finalizar({ ok: false, erro: writeErr.message });
          return;
        }
        port.drain((drainErr) => {
          if (drainErr) {
            finalizar({ ok: false, erro: drainErr.message });
            return;
          }
          finalizar({ ok: true });
        });
      });
    });

    port.once("error", (err) => finalizar({ ok: false, erro: err.message }));
  });
}
