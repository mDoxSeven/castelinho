import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { _electron as electron, expect, test } from "@playwright/test";
import { configurarPin } from "./configurarPin";

const MAIN_ENTRY = join(__dirname, "..", "out", "main", "index.js");

const ELECTRON_ENV = { ...process.env };
delete ELECTRON_ENV.ELECTRON_RUN_AS_NODE;

test.beforeAll(() => {
  if (!existsSync(MAIN_ENTRY)) {
    throw new Error(
      `Build do Electron não encontrado em ${MAIN_ENTRY}. Rode "npm run build" antes do teste E2E.`,
    );
  }
});

/**
 * Restaurar troca o arquivo do banco e reinicia o app inteiro
 * (app.relaunch()/app.exit()) — não dá pra reconectar o Playwright no
 * processo novo de forma confiável, então este teste só confirma a parte que
 * é realmente arriscada: o fluxo de confirmação na tela funciona e o
 * processo termina de verdade (não trava) depois de clicar em restaurar.
 */
test("backup: restaurar exige digitar a frase de confirmação e derruba o processo pra reiniciar", async () => {
  const userDataDir = mkdtempSync(join(tmpdir(), "castelinho-e2e-"));

  const app = await electron.launch({
    args: [MAIN_ENTRY, `--user-data-dir=${userDataDir}`],
    env: ELECTRON_ENV,
  });

  let processoSaiu = false;

  try {
    const window = await app.firstWindow();
    await window.waitForLoadState("domcontentloaded");

    for (const digito of ["1", "0", "1", "0"]) {
      await window.getByRole("button", { name: digito, exact: true }).click();
    }
    await window.getByRole("button", { name: "Entrar" }).click();
    await configurarPin(window);
    await expect(window.getByText("Mapa de mesas")).toBeVisible({ timeout: 15_000 });

    await window.getByRole("button", { name: "Configurar PDV" }).click();
    await window.getByRole("button", { name: "Fazer ou restaurar backup" }).click();
    await expect(window.getByRole("heading", { name: "Fazer ou restaurar backup" })).toBeVisible();
    await expect(window.getByText(/KB|MB/).first()).toBeVisible({ timeout: 10_000 });

    await window.getByRole("button", { name: "Restaurar" }).first().click();
    const botaoConfirmar = window.getByRole("button", { name: "Restaurar e reiniciar" });
    await expect(botaoConfirmar).toBeDisabled();

    await window.getByPlaceholder(/Digite RESTAURAR/).fill("restaurar");
    await expect(botaoConfirmar).toBeEnabled();

    const saidaDoProcesso = new Promise<void>((resolve) => {
      app.process().once("exit", () => {
        processoSaiu = true;
        resolve();
      });
    });

    await botaoConfirmar.click();
    await Promise.race([
      saidaDoProcesso,
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout esperando o processo sair")), 15_000)),
    ]);

    expect(processoSaiu).toBe(true);
  } finally {
    if (!processoSaiu) {
      await app.close().catch(() => {});
    }
    rmSync(userDataDir, { recursive: true, force: true });
  }
});
