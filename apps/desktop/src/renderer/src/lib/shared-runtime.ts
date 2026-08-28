/**
 * @castelinho/shared e @castelinho/core são compilados como CommonJS (para o
 * processo main via Node) com um barril de reexport (`__exportStar`) no
 * index. O bundler do renderer (Rollup) não consegue detectar estaticamente
 * os named exports através desse barril, só do arquivo direto — por isso
 * importamos aqui do caminho interno em vez de `@castelinho/shared`/`core`.
 * Todo o resto da UI importa dessas duas linhas, não direto do pacote.
 */
export { formatCentavos, reaisParaCentavos } from "@castelinho/shared/dist/currency";
export { calcularPrecoItemPizza } from "@castelinho/core/dist/pricing";
export { calcularDivisaoIgual, calcularTotalComDescontoETaxa } from "@castelinho/core/dist/caixa";
export { correspondeComTolerancia } from "@castelinho/core/dist/busca";
export { conectarRealtime } from "@castelinho/realtime/dist/client";
