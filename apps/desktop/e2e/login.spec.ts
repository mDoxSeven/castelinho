import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { _electron as electron, expect, test } from "@playwright/test";
import { configurarPin } from "./configurarPin";

const MAIN_ENTRY = join(__dirname, "..", "out", "main", "index.js");

/**
 * Algumas máquinas de desenvolvedor têm ELECTRON_RUN_AS_NODE=1 fixado no
 * ambiente (usado por outras ferramentas). O Electron verifica apenas se a
 * variável EXISTE (não seu valor) — então é preciso remover a chave de
 * verdade, não só esvaziá-la, senão ele nunca abre janela nenhuma.
 */
const ELECTRON_ENV = { ...process.env };
delete ELECTRON_ENV.ELECTRON_RUN_AS_NODE;

test.beforeAll(() => {
  if (!existsSync(MAIN_ENTRY)) {
    throw new Error(
      `Build do Electron não encontrado em ${MAIN_ENTRY}. Rode "npm run build" antes do teste E2E.`,
    );
  }
});

test("login com PIN do administrador leva ao mapa de mesas com o cardápio carregado", async () => {
  const userDataDir = mkdtempSync(join(tmpdir(), "castelinho-e2e-"));

  const app = await electron.launch({
    args: [MAIN_ENTRY, `--user-data-dir=${userDataDir}`],
    env: ELECTRON_ENV,
  });

  try {
    const window = await app.firstWindow();
    await window.waitForLoadState("domcontentloaded");

    // PIN do administrador seedado (seção 11): 1010.
    for (const digito of ["1", "0", "1", "0"]) {
      await window.getByRole("button", { name: digito, exact: true }).click();
    }
    await window.getByRole("button", { name: "Entrar" }).click();
    await configurarPin(window);

    await expect(window.getByText("Mapa de mesas")).toBeVisible({ timeout: 15_000 });
    await expect(window.getByText("Admin Castelinho", { exact: false })).toBeVisible();

    await expect(window.getByRole("heading", { name: "Fazer pedido" })).toBeVisible();
    await expect(window.getByRole("button", { name: /^Mesa \d+ Livre Fazer pedido$/ }).first()).toBeVisible();
  } finally {
    await app.close();
    rmSync(userDataDir, { recursive: true, force: true });
  }
});

test("PIN incorreto mostra mensagem de erro e não entra", async () => {
  const userDataDir = mkdtempSync(join(tmpdir(), "castelinho-e2e-"));

  const app = await electron.launch({
    args: [MAIN_ENTRY, `--user-data-dir=${userDataDir}`],
    env: ELECTRON_ENV,
  });

  try {
    const window = await app.firstWindow();
    await window.waitForLoadState("domcontentloaded");

    for (const digito of ["9", "9", "9", "9"]) {
      await window.getByRole("button", { name: digito, exact: true }).click();
    }
    await window.getByRole("button", { name: "Entrar" }).click();

    await expect(window.getByRole("alert")).toContainText("PIN incorreto");
  } finally {
    await app.close();
    rmSync(userDataDir, { recursive: true, force: true });
  }
});
