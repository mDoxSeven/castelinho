import { resolve } from "node:path";
import { defineConfig, externalizeDepsPlugin } from "electron-vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
  },
  preload: {
    plugins: [externalizeDepsPlugin({ exclude: ["@castelinho/shared"] })],
    resolve: { preserveSymlinks: true },
  },
  renderer: {
    root: "src/renderer",
    // Pacotes do workspace (@castelinho/*) chegam como symlinks em
    // node_modules. Sem isso, o Vite resolve pro caminho real fora de
    // node_modules e pula a interoperabilidade CJS→ESM do Rollup, quebrando
    // named exports desses pacotes no bundle do renderer.
    resolve: {
      preserveSymlinks: true,
    },
    plugins: [react()],
    build: {
      rollupOptions: {
        input: resolve(__dirname, "src/renderer/index.html"),
      },
    },
  },
});
