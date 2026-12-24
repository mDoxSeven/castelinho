const assert = require("node:assert/strict");
const { cp, mkdtemp, readFile, mkdir, rm } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const { join } = require("node:path");
const { execFile } = require("node:child_process");
const { promisify } = require("node:util");
const net = require("node:net");
const { _electron: electron, expect } = require("@playwright/test");

async function main() {
  const temporario = await mkdtemp(join(tmpdir(), "castelinho-pacote-"));
  const pastaApp = join(temporario, "programa");
  const perfil = join(temporario, "dados");
  const ambiente = { ...process.env };
  delete ambiente.ELECTRON_RUN_AS_NODE;
  let app;
  let impressora;
  let portaServidor;
  let bytesImpressos = Buffer.alloc(0);
  try {
    await cp(join(__dirname, "../apps/desktop/dist/win-unpacked"), pastaApp, {
      recursive: true,
      dereference: true,
    });
    console.log("Aplicativo copiado para pasta isolada.");
    await mkdir(perfil);
    const reserva = net.createServer();
    await new Promise((resolve) => reserva.listen(0, "127.0.0.1", resolve));
    portaServidor = reserva.address().port;
    await new Promise((resolve) => reserva.close(resolve));
    const executavel = join(pastaApp, "Castelinho PDV.exe");
    const pacoteDb = join(
      pastaApp,
      "resources/app/node_modules/@castelinho/db",
    );
    const preparar =
      "const {openDatabase}=require(" +
      JSON.stringify(pacoteDb) +
      ");const db=openDatabase(" +
      JSON.stringify(join(perfil, "castelinho.db")) +
      ");db.prepare(\"UPDATE configuracoes SET valor = ? WHERE chave = 'server.port'\").run(" +
      JSON.stringify(String(portaServidor)) +
      ");db.close();";
    await promisify(execFile)(executavel, ["--eval", preparar], {
      env: { ...ambiente, ELECTRON_RUN_AS_NODE: "1" },
      windowsHide: true,
    });
    const iniciar = () =>
      electron.launch({
        executablePath: executavel,
        args: ["--user-data-dir=" + perfil],
        env: ambiente,
        timeout: 30000,
      });
    app = await iniciar();
    const janela = await app.firstWindow();
    console.log("Aplicativo empacotado aberto.");
    const dadosUsados = await app.evaluate(({ app }) => ({
      perfil: app.getPath("userData"),
      empacotado: app.isPackaged,
    }));
    assert.equal(dadosUsados.empacotado, true);
    assert.equal(dadosUsados.perfil, perfil);
    for (const digito of "1010")
      await janela.getByRole("button", { name: digito, exact: true }).click();
    await janela.getByRole("button", { name: "Entrar", exact: true }).click();
    await janela.getByLabel("Novo PIN", { exact: true }).fill("839172");
    await janela.getByLabel("Confirme o novo PIN").fill("839172");
    await janela
      .getByRole("button", { name: "Salvar PIN", exact: true })
      .click();
    await expect(
      janela.getByRole("heading", { name: "Fazer pedido", exact: true }),
    ).toBeVisible();
    console.log("Primeiro acesso validado.");
    await janela
      .getByRole("button", { name: "Gerenciar caixa", exact: true })
      .click();
    await expect(
      janela.getByRole("heading", { name: "Relatório diário", exact: true }),
    ).toBeVisible();
    await janela.getByPlaceholder("0,00").fill("50,00");
    await janela
      .getByRole("button", { name: "Abrir caixa", exact: true })
      .click();
    await expect(
      janela.getByText("Caixa aberto desde", { exact: true }),
    ).toBeVisible();
    await janela.getByRole("button", { name: "← Voltar", exact: true }).click();
    await janela
      .getByRole("button", { name: /^Mesa \d+ Livre Fazer pedido$/ })
      .first()
      .click();
    await janela.getByRole("button", { name: "Bebidas", exact: true }).click();
    await janela
      .getByText("Coca-Cola Lata 350ml", { exact: true })
      .first()
      .click();
    await expect(
      janela
        .locator("aside")
        .getByText("Coca-Cola Lata 350ml", { exact: true }),
    ).toBeVisible();
    await janela
      .locator("aside")
      .getByRole("button", { name: "Receber pagamento", exact: true })
      .click();
    const modal = janela.getByRole("dialog", { name: "Receber pagamento" });
    await modal
      .getByRole("button", { name: "Confirmar pagamento", exact: true })
      .click();
    await expect(
      modal.getByText("Conta fechada!", { exact: false }),
    ).toBeVisible();
    await modal.getByRole("button", { name: "OK", exact: true }).click();
    await janela
      .getByRole("button", { name: "Gerenciar caixa", exact: true })
      .click();
    const painel = janela.locator("#relatorio-diario");
    await expect(
      painel.getByText("R$ 6,60", { exact: true }).first(),
    ).toBeVisible();
    const pdfPath = join(temporario, "relatorio.pdf");
    await app.evaluate(({ dialog }, destino) => {
      dialog.showSaveDialog = async () => ({
        canceled: false,
        filePath: destino,
      });
    }, pdfPath);
    await painel
      .getByRole("button", { name: "Salvar PDF", exact: true })
      .click();
    await expect(painel.getByText("PDF salvo.", { exact: true })).toBeVisible();
    assert.equal((await readFile(pdfPath)).subarray(0, 5).toString(), "%PDF-");
    console.log("Venda, caixa contínuo e PDF validados.");
    impressora = net.createServer((socket) =>
      socket.on("data", (dados) => {
        bytesImpressos = Buffer.concat([bytesImpressos, dados]);
      }),
    );
    await new Promise((resolve) => impressora.listen(0, "127.0.0.1", resolve));
    const portaImpressora = impressora.address().port;
    const cadastrada = await janela.evaluate(
      (porta) =>
        window.castelinho.impressoras.salvar({
          destino: "caixa",
          nome: "Validação",
          tipoConexao: "rede",
          host: "127.0.0.1",
          porta,
        }),
      portaImpressora,
    );
    assert.equal(cadastrada.destino, "caixa");
    await painel
      .getByRole("button", { name: "Imprimir relatório", exact: true })
      .click();
    await expect(
      painel.getByText("Relatório enviado à impressora.", { exact: true }),
    ).toBeVisible();
    assert.ok(bytesImpressos.includes(Buffer.from("RELATORIO DIARIO")));
    assert.ok(bytesImpressos.includes(Buffer.from("CUSTOS REGISTRADOS")));
    const raizHttp = "http://127.0.0.1:" + portaServidor;
    assert.equal(
      (await fetch(raizHttp + "/api/health").then((r) => r.json())).status,
      "ok",
    );
    const display = await fetch(raizHttp + "/display/");
    assert.equal(display.status, 200);
    const html = await display.text();
    const asset = html.match(/src=\"([^\"]+\.js)\"/);
    assert.ok(asset);
    assert.equal(
      (await fetch(new URL(asset[1], raizHttp + "/display/"))).status,
      200,
    );
    await janela.getByRole("button", { name: "← Voltar", exact: true }).click();
    await janela
      .getByRole("button", { name: "Gerenciar equipe", exact: true })
      .click();
    await expect(
      janela.getByRole("heading", {
        name: "Pagamentos e descontos de funcionários",
      }),
    ).toBeVisible();
    await janela.getByRole("button", { name: "← Voltar", exact: true }).click();
    await janela
      .getByRole("button", { name: "Editar cardápio", exact: true })
      .click();
    await expect(
      janela.getByRole("heading", { name: "Histórico de preços" }),
    ).toBeVisible();
    await app.close();
    app = null;
    app = await iniciar();
    const reaberta = await app.firstWindow();
    for (const digito of "839172")
      await reaberta.getByRole("button", { name: digito, exact: true }).click();
    await reaberta.getByRole("button", { name: "Entrar", exact: true }).click();
    await reaberta
      .getByRole("button", { name: "Gerenciar caixa", exact: true })
      .click();
    await expect(
      reaberta.getByText("Caixa aberto desde", { exact: true }),
    ).toBeVisible();
    await expect(
      reaberta
        .locator("#relatorio-diario")
        .getByText("R$ 6,60", { exact: true })
        .first(),
    ).toBeVisible();
    console.log(
      "Pacote validado fora do projeto: primeiro acesso, venda, caixa contínuo, PDF, impressão ESC/POS, painéis web e persistência.",
    );
  } finally {
    if (app) await app.close();
    if (impressora) await new Promise((resolve) => impressora.close(resolve));
    await rm(temporario, { recursive: true, force: true });
  }
}

main().catch((erro) => {
  console.error(erro);
  process.exitCode = 1;
});
