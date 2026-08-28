# Como contribuir

Obrigado por contribuir com o Castelinho PDV. O projeto é um monorepo npm
voltado principalmente para Windows e operação local.

## Preparação

1. Instale Node.js 20 ou superior.
2. Execute `npm install`.
3. Execute `npm run setup` para compilar os pacotes e preparar os módulos nativos.
4. Use `npm run dev` durante o desenvolvimento.

## Antes de enviar uma alteração

Execute:

```powershell
npm run build
npm test
```

Mudanças de banco devem entrar como uma nova migração numerada em
`packages/db/src/migrations`; migrações publicadas nunca devem ser reescritas.
Regras de negócio devem permanecer em `packages/core` ou `packages/db`, com
testes próximos ao código afetado.

## Pull requests

- Explique o problema e o resultado esperado.
- Mantenha o escopo pequeno e evite alterações não relacionadas.
- Inclua testes para regras novas ou correções de regressão.
- Não envie bancos SQLite, logs, builds, instaladores, certificados ou arquivos `.env`.
- Para mudanças visuais, inclua uma captura de tela quando possível.

## Commits

Prefira mensagens curtas e objetivas em português, por exemplo:

- `feat: adiciona terminal do garçom`
- `fix: evita impressão duplicada da comanda`
- `docs: atualiza manual de operação`
