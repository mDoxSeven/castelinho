const { chromium } = require("playwright");
const { readFile, mkdir } = require("node:fs/promises");
const { join } = require("node:path");

async function main() {
  const destino = join(__dirname, "../release");
  await mkdir(destino, { recursive: true });
  const navegador = await chromium.launch({
    channel: "chrome",
    headless: true,
  });
  try {
    const pagina = await navegador.newPage();
    await pagina.setContent(
      await readFile(
        join(__dirname, "../docs/MANUAL-INSTALACAO-E-DUVIDAS.html"),
        "utf8",
      ),
    );
    await pagina.pdf({
      path: join(destino, "Castelinho-PDV-Manual.pdf"),
      format: "A4",
      printBackground: true,
    });
    console.log("Manual gerado em release/Castelinho-PDV-Manual.pdf");
  } finally {
    await navegador.close();
  }
}

main().catch((erro) => {
  console.error(erro);
  process.exitCode = 1;
});
