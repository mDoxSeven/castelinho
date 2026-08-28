/**
 * @castelinho/shared é compilado como CommonJS (consumido pelo processo main
 * via Node). O bundler do display (Rollup) não detecta named exports através
 * do barril de reexport do pacote — importamos direto do arquivo interno,
 * mesmo ajuste já usado no renderer do Electron (lib/shared-runtime.ts).
 */
export { formatCentavos } from "@castelinho/shared/dist/currency";
