/**
 * Preview local do preço da pizza montada pelo cliente — mesmo ajuste de
 * import direto usado em `lib/currency.ts` (o bundler não detecta named
 * exports pelo barril CommonJS de `@castelinho/core`). Só pra feedback
 * instantâneo sem round-trip: o servidor recalcula tudo de novo ao receber o
 * pedido e de novo quando o caixa aceita, então não há risco de o cliente
 * "forçar" um preço diferente do real.
 */
export { calcularPrecoItemPizza } from "@castelinho/core/dist/pricing";
