#!/usr/bin/env node
/**
 * Algumas máquinas têm ELECTRON_RUN_AS_NODE=1 fixado no ambiente do usuário
 * (usado por outra ferramenta local). O Electron verifica apenas se a
 * variável EXISTE, não seu valor — então defini-la como string vazia não
 * basta, é preciso removê-la de fato antes de lançar o app, senão ele nunca
 * abre janela nenhuma (roda como um processo Node comum).
 */
const { spawnSync } = require("node:child_process");
const { dirname, join } = require("node:path");

const env = { ...process.env };
delete env.ELECTRON_RUN_AS_NODE;

const [command, ...args] = process.argv.slice(2);
const pacote = { "electron-vite": "electron-vite", playwright: "@playwright/test" }[command];
if (!pacote) throw new Error(`Comando desconhecido: ${command}`);
const manifesto = require.resolve(`${pacote}/package.json`);
const cli = join(dirname(manifesto), require(manifesto).bin[command]);
const result = spawnSync(process.execPath, [cli, ...args], {
  stdio: "inherit",
  env,
});

if (result.error) throw result.error;
process.exit(result.status ?? 1);
