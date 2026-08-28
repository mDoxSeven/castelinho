/** Remove tudo que não é dígito, para permitir busca de cliente por telefone (seção 5.1). */
export function normalizarTelefone(telefone: string): string {
  return telefone.replace(/\D/g, "");
}
