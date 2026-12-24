import { randomBytes } from "node:crypto";
import type { Usuario } from "@castelinho/shared";

const DURACAO_SESSAO_MS = 12 * 60 * 60 * 1000;

interface SessaoGarcom {
  usuario: Usuario;
  terminal: "garcom" | "cozinha";
  expiraEm: number;
}

const sessoes = new Map<string, SessaoGarcom>();

export function criarSessaoGarcom(usuario: Usuario, terminal: SessaoGarcom["terminal"], agora = Date.now()): { token: string; expiraEm: string } {
  for (const [chave, sessao] of sessoes) if (sessao.expiraEm <= agora) sessoes.delete(chave);
  if (sessoes.size >= 500) throw new Error("Limite de sessões ativas atingido.");
  const token = randomBytes(32).toString("hex");
  const expiraEm = agora + DURACAO_SESSAO_MS;
  sessoes.set(token, { usuario, expiraEm, terminal });
  return { token, expiraEm: new Date(expiraEm).toISOString() };
}

export function buscarUsuarioSessaoGarcom(token: string | undefined, terminal: SessaoGarcom["terminal"], agora = Date.now()): Usuario | null {
  if (!token) return null;
  const sessao = sessoes.get(token);
  if (!sessao) return null;
  if (sessao.expiraEm <= agora) {
    sessoes.delete(token);
    return null;
  }
  return sessao.terminal === terminal ? sessao.usuario : null;
}

export function revogarSessoesEquipe(usuarioId: number): void {
  for (const [chave, sessao] of sessoes) if (sessao.usuario.id === usuarioId) sessoes.delete(chave);
}

export function encerrarSessaoGarcom(token: string | undefined): void {
  if (token) sessoes.delete(token);
}

export function tokenBearer(authorization: string | undefined): string | undefined {
  if (!authorization?.startsWith("Bearer ")) return undefined;
  const token = authorization.slice(7).trim();
  return token || undefined;
}
