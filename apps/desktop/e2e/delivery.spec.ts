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
 * Golden path do delivery simplificado (seção 5.5): telefone novo → cadastra
 * cliente e endereço na hora, escolhe bairro → taxa aparece no total antes de
 * qualquer item ser lançado, e continua correta depois de adicionar um item.
 */
test("delivery: abre pedido com cliente/endereço novos e a taxa do bairro entra no total", async () => {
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

    const bairros = await window.evaluate(() => window.castelinho.bairros.listar());
    const centro = bairros.find((b) => b.nome === "Centro")!;

    await window.getByRole("button", { name: "Delivery Pedido com endereço de entrega" }).click();
    await expect(window.getByText("Fazer pedido para entrega")).toBeVisible();

    await window.getByPlaceholder("(11) 90000-0000").fill("11977778888");
    await window.getByRole("button", { name: "Buscar" }).click();
    await expect(window.getByText("Cliente novo", { exact: false })).toBeVisible({ timeout: 10_000 });

    await window.getByPlaceholder("Nome do cliente").fill("Cliente Delivery Teste");
    await window.locator("select").selectOption(String(centro.id));
    await window.getByPlaceholder("Endereço (rua, número)").fill("Rua de Teste, 500");

    await expect(window.getByText(`Taxa de entrega:`)).toContainText("R$ 5,00");

    await window.getByRole("button", { name: "Continuar para os itens" }).click();
    await expect(window.getByRole("heading", { name: "Anotar itens" })).toBeVisible({ timeout: 10_000 });
    await expect(window.getByText(/^Delivery · Pedido #/)).toBeVisible();
    await expect(window.getByText("inclui R$ 5,00 de entrega")).toBeVisible();

    await window.getByRole("button", { name: "Bebidas" }).click();
    await window.getByText("Coca-Cola Lata 350ml").first().click();

    // Coca-Cola (R$ 6,00) + taxa de entrega (R$ 5,00) = R$ 11,00.
    await expect(window.locator("aside").getByText("R$ 11,00")).toBeVisible({ timeout: 10_000 });
    await expect(window.locator("aside").getByText("Taxa de entrega")).toBeVisible();
  } finally {
    await app.close();
    rmSync(userDataDir, { recursive: true, force: true });
  }
});
