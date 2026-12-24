// Identificador apenas da interface, não é um token de autenticação.
// randomUUID não existe em navegadores que acessam o PDV por HTTP na rede local.
let sequencia = 0;
export function criarChaveCarrinho(): string {
  sequencia += 1;
  return `item-${Date.now().toString(36)}-${sequencia.toString(36)}`;
}
