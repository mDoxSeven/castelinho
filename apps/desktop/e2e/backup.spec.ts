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

/**
 * Cobre só o caminho não-destrutivo (criar/listar backup). Restaurar reinicia
 * o processo inteiro via app.relaunch()/app.exit() — testar isso com
 * Playwright exigiria lidar com a app inteira morrendo no meio do teste, o
 * que é mais risco de teste flaky do que valor; fica coberto manualmente.
 */
test("backup: o app já cria um backup automático ao abrir, e dá pra forçar outro na tela de configurações", async () => {
  const userDataDir = mkdtempSync(join(tmpdir(), "castelinho-e2e-"));

  const app = await electron.launch({
    args: [MAIN_ENTRY, `--user-data-dir=${userDataDir}`],
    env: ELECTRON_ENV,
  });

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

    // O backup automático do startup já deve aparecer na lista.
    await expect(window.getByText(/KB|MB/).first()).toBeVisible({ timeout: 10_000 });

    await window.getByRole("button", { name: "Fazer backup agora" }).click();
    await expect(window.getByText("Backup criado.")).toBeVisible({ timeout: 10_000 });

    const linhasDeBackup = await window.getByText(/KB|MB/).count();
    expect(linhasDeBackup).toBeGreaterThanOrEqual(2);
  } finally {
    await app.close();
    rmSync(userDataDir, { recursive: true, force: true });
  }
});
