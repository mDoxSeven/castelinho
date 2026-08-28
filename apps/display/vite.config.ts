import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  // Servido pelo Fastify do caixa sob o prefixo /display/ (seção 7.2).
  base: "/display/",
  // Pacotes do workspace chegam como symlink em node_modules; sem isso o
  // Rollup resolve pro caminho real e perde a interoperabilidade CJS→ESM.
  resolve: {
    preserveSymlinks: true,
  },
  plugins: [react()],
  build: {
    outDir: "dist",
  },
});
