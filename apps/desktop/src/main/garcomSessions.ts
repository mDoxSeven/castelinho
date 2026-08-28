import { randomBytes } from "node:crypto";
import type { Usuario } from "@castelinho/shared";

const DURACAO_SESSAO_MS = 12 * 60 * 60 * 1000;

interface SessaoGarcom {
  usuario: Usuario;
  expiraEm: number;
}

const sessoes = new Map<string, SessaoGarcom>();

export function criarSessaoGarcom(usuario: Usuario, agora = Date.now()): { token: string; expiraEm: string } {
  const token = randomBytes(32).toString("hex");
  const expiraEm = agora + DURACAO_SESSAO_MS;
  sessoes.set(token, { usuario, expiraEm });
  return { token, expiraEm: new Date(expiraEm).toISOString() };
}

export function buscarUsuarioSessaoGarcom(token: string | undefined, agora = Date.now()): Usuario | null {
  if (!token) return null;
  const sessao = sessoes.get(token);
  if (!sessao) return null;
  if (sessao.expiraEm <= agora) {
    sessoes.delete(token);
    return null;
  }
  return sessao.usuario;
}

export function encerrarSessaoGarcom(token: string | undefined): void {
  if (token) sessoes.delete(token);
}

export function tokenBearer(authorization: string | undefined): string | undefined {
  if (!authorization?.startsWith("Bearer ")) return undefined;
  const token = authorization.slice(7).trim();
  return token || undefined;
}
