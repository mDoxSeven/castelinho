import { Socket } from "node:net";
import { networkInterfaces } from "node:os";
import Bonjour from "bonjour-service";
import type { ImpressoraEncontrada } from "@castelinho/shared";

/** IPv4 de interfaces de rede locais reais (Wi-Fi/Ethernet), ignorando loopback e virtuais desligadas. */
export function listarIpsLocais(): string[] {
  const interfaces = networkInterfaces();
  const ips: string[] = [];
  for (const infos of Object.values(interfaces)) {
    for (const info of infos ?? []) {
      if (info.family === "IPv4" && !info.internal) {
        ips.push(info.address);
      }
    }
  }
  return ips;
}

/** Todos os hosts de uma sub-rede /24 a partir de um IP local (ex.: 192.168.0.7 -> 192.168.0.1..254). */
export function calcularFaixaSubRede(ipLocal: string): string[] {
  const partes = ipLocal.split(".");
  if (partes.length !== 4) return [];
  const prefixo = partes.slice(0, 3).join(".");
  const ips: string[] = [];
  for (let ultimoOcteto = 1; ultimoOcteto <= 254; ultimoOcteto += 1) {
    ips.push(`${prefixo}.${ultimoOcteto}`);
  }
  return ips;
}

function testarPorta(ip: string, porta: number, timeoutMs: number): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = new Socket();
    let resolvido = false;

    function finalizar(aberto: boolean): void {
      if (resolvido) return;
      resolvido = true;
      socket.destroy();
      resolve(aberto);
    }

    socket.setTimeout(timeoutMs);
    socket.once("connect", () => finalizar(true));
    socket.once("timeout", () => finalizar(false));
    socket.once("error", () => finalizar(false));
    socket.connect(porta, ip);
  });
}

export interface OpcoesEscaneamento {
  porta?: number;
  timeoutMs?: number;
  concorrencia?: number;
  /** Lista explícita de IPs a testar — se omitida, varre a sub-rede /24 de cada interface local (seção 7.3). */
  ips?: string[];
}

/**
 * Varre a sub-rede procurando algo respondendo na porta 9100 (impressoras
 * ESC/POS de rede — seção 7.3). Roda em paralelo com um limite de
 * concorrência pra não demorar minutos numa faixa /24 inteira.
 */
export async function escanearImpressorasNaRede(
  opcoes: OpcoesEscaneamento = {},
): Promise<ImpressoraEncontrada[]> {
  const porta = opcoes.porta ?? 9100;
  const timeoutMs = opcoes.timeoutMs ?? 500;
  const concorrencia = opcoes.concorrencia ?? 50;

  const alvos = new Set<string>(
    opcoes.ips ?? listarIpsLocais().flatMap((ip) => calcularFaixaSubRede(ip)),
  );
  const fila = [...alvos];
  const encontrados: ImpressoraEncontrada[] = [];

  async function worker(): Promise<void> {
    let ip = fila.shift();
    while (ip != null) {
      if (await testarPorta(ip, porta, timeoutMs)) {
        encontrados.push({ host: ip, origem: "rede" });
      }
      ip = fila.shift();
    }
  }

  await Promise.all(Array.from({ length: Math.min(concorrencia, fila.length) }, () => worker()));
  return encontrados;
}

/**
 * Descoberta de impressoras de rede via mDNS/Bonjour (seção 7.3), somada à
 * varredura de sub-rede acima — a maioria das térmicas ESC/POS não anuncia
 * serviço mDNS, mas modelos com suporte a AirPrint/driverless costumam
 * responder em `_pdl-datastream._tcp` (a mesma porta 9100/RAW) ou
 * `_printer._tcp`.
 */
export function escanearImpressorasMdns(timeoutMs = 3000): Promise<ImpressoraEncontrada[]> {
  return new Promise((resolve) => {
    const bonjour = new Bonjour();
    const encontrados = new Map<string, ImpressoraEncontrada>();

    function registrar(servico: { referer?: { address?: string }; addresses?: string[] }): void {
      const host = servico.referer?.address ?? servico.addresses?.[0];
      if (host) encontrados.set(host, { host, origem: "mdns" });
    }

    const buscaRaw = bonjour.find({ type: "pdl-datastream" }, registrar);
    const buscaPrinter = bonjour.find({ type: "printer" }, registrar);

    setTimeout(() => {
      buscaRaw.stop();
      buscaPrinter.stop();
      bonjour.destroy();
      resolve([...encontrados.values()]);
    }, timeoutMs);
  });
}
