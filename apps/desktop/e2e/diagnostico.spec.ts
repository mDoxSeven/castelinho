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
 * Fase 7 — Bluetooth (via porta COM pareada no Windows) e descoberta de rede
 * (mDNS): a tela de Diagnóstico mostra IP/porta/mDNS/clientes conectados, e
 * a tela de Configurações deixa escolher conexão por rede ou por
 * Bluetooth/serial por impressora.
 */
test("diagnóstico: mostra rede local e a tela de impressoras aceita conexão Bluetooth/serial", async () => {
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

    await window.getByRole("button", { name: "Verificar conexão" }).click();
    await expect(window.getByText("Rede local")).toBeVisible();
    await expect(window.getByText("Porta", { exact: true })).toBeVisible();
    await expect(window.getByText("Descoberta mDNS (_castelinho._tcp)")).toBeVisible();
    await expect(window.getByText("Anunciando")).toBeVisible({ timeout: 10_000 });
    await expect(window.getByText("Nenhuma impressora configurada.")).toBeVisible();

    await window.getByRole("button", { name: "← Voltar" }).click();
    await window.getByRole("button", { name: "Configurar PDV" }).click();
    await expect(window.getByText("Impressoras (rede, Bluetooth e serial)")).toBeVisible();

    // Troca a Cozinha pra Bluetooth/serial: aparece o seletor de porta COM em vez de IP/porta.
    const cardCozinha = window.getByTestId("impressora-card-cozinha");
    await cardCozinha.getByRole("button", { name: "Bluetooth / serial" }).click();
    await expect(cardCozinha.getByText("Porta COM", { exact: true })).toBeVisible();
    await expect(cardCozinha.getByPlaceholder("Ou digite a porta, ex.: COM5")).toBeVisible();

    await cardCozinha.getByPlaceholder("Ou digite a porta, ex.: COM5").fill("COM5");
    await cardCozinha.getByRole("button", { name: "Salvar" }).click();
    await expect(cardCozinha.getByRole("button", { name: "Atualizar" })).toBeVisible({ timeout: 10_000 });
  } finally {
    await app.close();
    rmSync(userDataDir, { recursive: true, force: true });
  }
});
