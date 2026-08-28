import { SerialPort } from "serialport";
import type { PortaSerialEncontrada } from "@castelinho/shared";
import type { EnvioResultado } from "./sender";

/**
 * Portas COM disponíveis (seção 7.1/7.4). Uma impressora Bluetooth pareada
 * pelo Windows aparece aqui como uma porta COM virtual — o pareamento em si
 * é feito no Bluetooth do Windows, não pelo Castelinho.
 */
export async function listarPortasSeriais(): Promise<PortaSerialEncontrada[]> {
  const portas = await SerialPort.list();
  return portas.map((porta) => ({
    caminho: porta.path,
    fabricante: porta.manufacturer ?? porta.pnpId ?? null,
  }));
}

/**
 * Envia bytes ESC/POS por uma porta serial/COM (impressora Bluetooth pareada
 * no Windows ou impressora serial antiga — seção 7.1/7.4). Mesmo contrato do
 * envio por rede: nunca rejeita, dispositivo desligado ou porta ocupada é
 * cenário normal (seção 14), não exceção.
 */
export function enviarParaImpressoraSerial(caminho: string, dados: Buffer, timeoutMs = 5000): Promise<EnvioResultado> {
  return new Promise((resolve) => {
    let finalizado = false;
    const port = new SerialPort({ path: caminho, baudRate: 9600, autoOpen: false });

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
