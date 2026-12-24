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
 * Golden path da tela de Clientes: busca por nome, seleciona e edita um
 * cadastro existente, cadastra um cliente novo e adiciona um endereço.
 */
test("clientes: busca, edita cadastro existente, cadastra novo e adiciona endereço", async () => {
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

    await window.getByRole("button", { name: "Buscar clientes" }).click();
    await expect(window.getByText("Ana Paula Ferreira")).toBeVisible({ timeout: 10_000 });

    // Busca por nome parcial.
    await window.getByPlaceholder("Buscar por nome ou telefone").fill("Bruno");
    await window.getByRole("button", { name: "Buscar" }).click();
    await expect(window.getByText("Bruno Costa Lima")).toBeVisible({ timeout: 10_000 });
    await expect(window.getByText("Ana Paula Ferreira")).toHaveCount(0);

    // Seleciona e edita o cadastro existente.
    await window.getByText("Bruno Costa Lima").click();
    await expect(window.getByLabel("Nome")).toHaveValue("Bruno Costa Lima");
    await expect(window.getByLabel("Telefone")).toHaveValue("(11) 97722-3344");

    await window.getByLabel("Observações (opcional)").fill("Cliente fiel, sempre pede calabresa");
    await window.getByRole("button", { name: "Salvar" }).click();
    await expect(window.getByText("Salvo.")).toBeVisible({ timeout: 10_000 });

    // Cadastra cliente novo.
    await window.getByRole("button", { name: "+ Novo cliente" }).click();
    await window.getByPlaceholder("Nome", { exact: true }).fill("Cliente Teste E2E");
    await window.getByPlaceholder("Telefone", { exact: true }).fill("11955554444");
    await window.getByRole("button", { name: "Cadastrar" }).click();
    await expect(window.getByLabel("Nome")).toHaveValue("Cliente Teste E2E", { timeout: 10_000 });
    await expect(window.getByText("Nenhum endereço cadastrado.")).toBeVisible();

    // Adiciona um endereço pro cliente recém-criado.
    const bairros = await window.evaluate(() => window.castelinho.bairros.listar());
    const centro = bairros.find((b) => b.nome === "Centro")!;

    await window.getByRole("button", { name: "+ Novo endereço" }).click();
    await window.locator("select").selectOption(String(centro.id));
    await window.getByPlaceholder("Endereço (rua, número)").fill("Rua Nova, 42");
    await window.getByRole("button", { name: "Adicionar endereço" }).click();

    await expect(window.getByText("Rua Nova, 42", { exact: false })).toBeVisible({ timeout: 10_000 });
    await expect(window.getByText("Centro", { exact: false })).toBeVisible();
  } finally {
    await app.close();
    rmSync(userDataDir, { recursive: true, force: true });
  }
});
