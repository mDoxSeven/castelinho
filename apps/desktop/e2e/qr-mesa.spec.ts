import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { _electron as electron, chromium, expect, test, type Browser } from "@playwright/test";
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
 * Ponta a ponta do "QR de mesa": abre a URL que o QR carregaria num
 * navegador comum (simulando o celular do cliente), chama o garçom, e
 * confirma que o app do staff recebe o aviso em tempo real pelo WebSocket —
 * sem nenhum refresh manual — e que "Atendido" limpa a notificação.
 */
test("QR de mesa: cliente vê o cardápio e chama o garçom, staff recebe em tempo real", async () => {
  const userDataDir = mkdtempSync(join(tmpdir(), "castelinho-e2e-"));
  const app = await electron.launch({
    args: [MAIN_ENTRY, `--user-data-dir=${userDataDir}`],
    env: ELECTRON_ENV,
  });

  let browserCliente: Browser | undefined;

  try {
    const staffWindow = await app.firstWindow();
    await staffWindow.waitForLoadState("domcontentloaded");

    for (const digito of ["1", "0", "1", "0"]) {
      await staffWindow.getByRole("button", { name: digito, exact: true }).click();
    }
    await staffWindow.getByRole("button", { name: "Entrar" }).click();
    await configurarPin(staffWindow);
    await expect(staffWindow.getByText("Mapa de mesas")).toBeVisible({ timeout: 15_000 });

    // O app conecta no WebSocket de forma assíncrona após o login (busca a
    // porta por IPC, só então abre a conexão) — sem esperar o handshake
    // terminar, a chamada do "cliente" abaixo poderia chegar antes de o
    // staff estar de fato escutando (evento não fica em buffer, seção 6).
    await staffWindow.waitForTimeout(1500);

    const porta = await staffWindow.evaluate(() =>
      window.castelinho.configuracoes.buscarServidor().then((r) => r.porta),
    );
    const mesas = await staffWindow.evaluate(() => window.castelinho.mesas.listar());
    const mesa = mesas[0];
    const ficha = await staffWindow.evaluate((id) => window.castelinho.impressao.urlFichaMesa(id), mesa.id);
    if (!ficha.ok) throw new Error(ficha.mensagem);
    const url = new URL(ficha.dado);
    url.host = `localhost:${porta}`;

    // Simula o celular do cliente escaneando o QR — abre a URL num navegador comum, fora do Electron.
    browserCliente = await chromium.launch();
    const clientePage = await browserCliente.newPage();
    await clientePage.goto(url.toString());

    await expect(clientePage.getByText(`Mesa ${mesa.numero}`)).toBeVisible({ timeout: 10_000 });
    const botaoChamar = clientePage.getByRole("button", { name: /Chamar garçom/ });
    await expect(botaoChamar).toBeVisible();

    await botaoChamar.click();
    await expect(clientePage.getByText("Garçom chamado!")).toBeVisible({ timeout: 10_000 });

    // Sem nenhum refresh: o app do staff recebe isso pelo mesmo WebSocket do painel de TV.
    await expect(staffWindow.getByText(`Mesa ${mesa.numero} chamou o garçom`)).toBeVisible({
      timeout: 10_000,
    });

    await staffWindow.getByRole("button", { name: "Atendido" }).click();
    await expect(staffWindow.getByText(`Mesa ${mesa.numero} chamou o garçom`)).toHaveCount(0);
  } finally {
    await browserCliente?.close();
    await app.close();
    rmSync(userDataDir, { recursive: true, force: true });
  }
});
