import type { Usuario } from "@castelinho/shared";

/**
 * Sessão do operador logado neste terminal. Em memória de propósito: cada
 * instância do app (caixa, tablet de garçom) tem seu próprio operador — não
 * é uma sessão compartilhada entre terminais.
 */
let usuarioAtual: Usuario | null = null;

export function getUsuarioAtual(): Usuario | null {
  return usuarioAtual;
}

export function setUsuarioAtual(usuario: Usuario | null): void {
  usuarioAtual = usuario;
}
