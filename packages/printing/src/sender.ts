import { Socket } from "node:net";

export interface EnvioResultado {
  ok: boolean;
  erro?: string;
}

/**
 * Envia bytes ESC/POS por socket TCP cru (porta 9100 / JetDirect — seção
 * 7.1), sem depender do spooler do Windows. Impressora desligada ou fora da
 * rede não deve travar o app: sempre resolve (nunca rejeita), com o erro
 * legível em `erro` para a fila de impressão decidir o retry.
 */
export function enviarParaImpressoraRede(
  host: string,
  porta: number,
  dados: Buffer,
  timeoutMs = 5000,
): Promise<EnvioResultado> {
  return new Promise((resolve) => {
    const socket = new Socket();
    let finalizado = false;

    function finalizar(resultado: EnvioResultado): void {
      if (finalizado) return;
      finalizado = true;
      socket.destroy();
      resolve(resultado);
    }

    socket.setTimeout(timeoutMs);
    socket.once("timeout", () =>
      finalizar({ ok: false, erro: `Tempo esgotado conectando em ${host}:${porta}.` }),
    );
    socket.once("error", (err) => finalizar({ ok: false, erro: err.message }));

    socket.connect(porta, host, () => {
      socket.write(dados, (err) => {
        if (err) {
          finalizar({ ok: false, erro: err.message });
          return;
        }
        finalizar({ ok: true });
      });
    });
  });
}
