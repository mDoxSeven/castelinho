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
 * Ponta a ponta do "pedido via QR": o cliente monta uma pizza meio a meio no
 * celular (mesma URL que o QR da mesa abriria) e envia — o pedido tem que
 * ficar pendente (não pode aparecer na cozinha nem virar comanda sozinho).
 * O staff recebe a notificação em tempo real, aceita, e só aí o item vira
 * comanda de verdade.
 */
test("pedido via QR: cliente monta pizza meio a meio, staff aceita e vira item de comanda", async () => {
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

    // Mesma espera que o QR de mesa já usa: o WS conecta de forma
    // assíncrona depois do login, então o pedido do "cliente" abaixo
    // precisa esperar o staff estar de fato escutando.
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
    const cardapio = await staffWindow.evaluate(() => window.castelinho.cardapio.buscar());
    const categoriaPizza = cardapio.categorias.find(
      (c) => (c.tipo === "pizza_salgada" || c.tipo === "pizza_doce") && c.sabores.length >= 2,
    )!;
    const [sabor1, sabor2] = categoriaPizza.sabores;

    browserCliente = await chromium.launch();
    const clientePage = await browserCliente.newPage();
    await clientePage.goto(url.toString());
    await expect(clientePage.getByText(`Mesa ${mesa.numero}`)).toBeVisible({ timeout: 10_000 });

    await clientePage.getByRole("button", { name: categoriaPizza.nome }).click();
    await expect(clientePage.getByText("1. Tamanho")).toBeVisible();

    // Meio a meio: dois sabores na mesma pizza. Sem exact:true — o botão
    // concatena nome + preço no texto acessível ("Abobrinha Grelhada R$ 32,00").
    await clientePage.getByRole("button", { name: sabor1.nome }).click();
    await clientePage.getByRole("button", { name: sabor2.nome }).click();
    await expect(clientePage.getByText("2. Sabores (2/4)")).toBeVisible();

    await clientePage.getByRole("button", { name: "+ Adicionar ao pedido" }).click();
    await expect(clientePage.getByRole("button", { name: /Ver pedido \(1\)/ })).toBeVisible();

    await clientePage.getByRole("button", { name: /Ver pedido/ }).click();
    await expect(clientePage.getByText(`${sabor1.nome} / ${sabor2.nome}`, { exact: false })).toBeVisible();
    await clientePage.getByRole("button", { name: "Enviar pedido pra equipe confirmar" }).click();

    await expect(clientePage.getByText("Pedido enviado!")).toBeVisible({ timeout: 10_000 });

    // Sem refresh manual: o staff recebe pelo mesmo WebSocket do painel de TV.
    await expect(staffWindow.getByText(`Mesa ${mesa.numero} mandou um pedido`)).toBeVisible({ timeout: 10_000 });
    await expect(staffWindow.getByText(sabor1.nome, { exact: false })).toBeVisible();

    // Não pode ter ido pra cozinha sozinho: nenhuma comanda aberta ainda pra essa mesa.
    const comandaAntesDoAceite = await staffWindow.evaluate(
      (mesaId) => window.castelinho.comandas.buscarAbertaPorMesa(mesaId),
      mesa.id,
    );
    expect(comandaAntesDoAceite).toBeNull();

    await staffWindow.getByRole("button", { name: "Aceitar" }).click();
    await expect(staffWindow.getByText(`Mesa ${mesa.numero} mandou um pedido`)).toHaveCount(0);

    // Aceitar navega o staff pra dentro da comanda recém-criada, com o item já lançado.
    await expect(staffWindow.getByText(`${sabor1.nome} / ${sabor2.nome}`, { exact: false })).toBeVisible({
      timeout: 10_000,
    });

    // E agora sim virou comanda de verdade, pronta pra imprimir/fechar normalmente.
    const comandaDepoisDoAceite = await staffWindow.evaluate(
      (mesaId) => window.castelinho.comandas.buscarAbertaPorMesa(mesaId),
      mesa.id,
    );
    expect(comandaDepoisDoAceite).not.toBeNull();

    // Cliente vê a confirmação em tempo quase real (polling), sem precisar reabrir nada.
    await expect(clientePage.getByText("Pedido aceito!")).toBeVisible({ timeout: 10_000 });
  } finally {
    await browserCliente?.close();
    await app.close();
    rmSync(userDataDir, { recursive: true, force: true });
  }
});
