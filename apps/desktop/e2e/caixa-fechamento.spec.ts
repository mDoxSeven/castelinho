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

test("caixa + fechar conta: abre caixa, lança item, fecha a comanda com pagamento exato", async () => {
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

    // Abre o caixa com um fundo de troco de R$ 50,00 — fecharComanda exige caixa aberto.
    await window.getByRole("button", { name: "Abrir caixa", exact: true }).click();
    await expect(window.getByRole("heading", { name: "Abrir caixa" })).toBeVisible();
    await window.getByPlaceholder("0,00").fill("50,00");
    await window.getByRole("button", { name: "Abrir caixa" }).click();
    await expect(window.getByText("Caixa aberto desde")).toBeVisible({ timeout: 10_000 });

    await window.getByRole("button", { name: "← Voltar" }).click();
    await expect(window.getByText("Mapa de mesas")).toBeVisible();

    // Abre a primeira mesa livre e lança uma Coca-Cola (categoria "Bebidas", R$ 6,00).
    await window.locator("main button", { hasText: "Livre" }).first().click();
    await expect(window.getByRole("button", { name: "Bebidas" })).toBeVisible({ timeout: 10_000 });
    await window.getByRole("button", { name: "Bebidas" }).click();
    await window.getByText("Coca-Cola Lata 350ml").first().click();
    await expect(window.locator("aside").getByText("Coca-Cola Lata 350ml")).toBeVisible({ timeout: 10_000 });

    // Fecha a conta: taxa de serviço de 10% já vem aceita por padrão, então o
    // pagamento sugerido (R$ 6,60) já bate exato com o total devido.
    await window.locator("aside").getByRole("button", { name: "Receber pagamento" }).click();
    const modal = window.getByRole("dialog", { name: "Receber pagamento" });
    await expect(modal.getByText("Total a pagar")).toBeVisible();
    await expect(modal.getByText("R$ 6,60", { exact: false })).toBeVisible();
    await expect(modal.getByText("Total conferido")).toBeVisible();

    await modal.getByRole("button", { name: "Confirmar pagamento" }).click();
    await expect(modal.getByText("Conta fechada!", { exact: false })).toBeVisible({ timeout: 10_000 });

    await modal.getByRole("button", { name: "OK" }).click();
    await expect(window.getByText("Mapa de mesas")).toBeVisible({ timeout: 10_000 });
  } finally {
    await app.close();
    rmSync(userDataDir, { recursive: true, force: true });
  }
});
