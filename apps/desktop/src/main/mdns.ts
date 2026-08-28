import Bonjour from "bonjour-service";

let bonjour: Bonjour | null = null;
let anunciado = false;

/**
 * Anuncia o caixa na rede local via mDNS/Bonjour como `_castelinho._tcp`
 * (seção 7.3) — clientes futuros (TV, tablets) acham o servidor sozinhos,
 * sem precisar digitar o IP.
 */
export function iniciarAnuncioMdns(porta: number): void {
  if (bonjour) return;
  bonjour = new Bonjour();
  bonjour.publish({ name: "Castelinho PDV", type: "castelinho", port: porta });
  anunciado = true;
}

export function pararAnuncioMdns(): void {
  bonjour?.unpublishAll(() => bonjour?.destroy());
  bonjour = null;
  anunciado = false;
}

export function mdnsAtivo(): boolean {
  return anunciado;
}
