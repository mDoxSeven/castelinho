const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const cp = require("node:child_process");
const assert = require("node:assert/strict");
const esbuild = require("esbuild");
const { chromium, expect } = require("@playwright/test");

async function main() {
  const temporario = fs.mkdtempSync(path.join(os.tmpdir(), "castelinho-interface-"));
  const dados = path.join(temporario, "cardapio.json");
  const moduloDb = path.resolve("packages/db/dist/index.js");
  cp.execFileSync(path.resolve("node_modules/electron/dist/electron.exe"), ["-e",
    `const fs=require('fs'),m=require(${JSON.stringify(moduloDb)});const db=m.openDatabase(':memory:');m.aplicarCardapioCastelinho(db);fs.writeFileSync(${JSON.stringify(dados)},JSON.stringify(m.buscarCardapio(db)));db.close();`],
    { env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" }, windowsHide: true, timeout: 30000 });
  const cardapio = JSON.parse(fs.readFileSync(dados, "utf8"));
  const bundle = esbuild.buildSync({ stdin: { resolveDir: process.cwd(), loader: "tsx", contents: `
    import React from 'react';import {createRoot} from 'react-dom/client';
    import Cardapio from './apps/desktop/src/renderer/src/screens/CardapioScreen';
    import Impressoras from './apps/desktop/src/renderer/src/components/ConfigurarImpressoras';
    import Pizza from './apps/desktop/src/renderer/src/components/PizzaBuilder';
    import {useCardapioStore} from './apps/desktop/src/renderer/src/store/useCardapioStore';
    const c=window.menuTeste;const modo=new URL(location.href).searchParams.get('tela');
    useCardapioStore.setState({cardapio:c,precificacao:{politicaMeioAMeio:'proporcional',bordaChargeMode:'por_pizza',taxaServicoPercentual:10}});
    const pizza=c.categorias.find(c=>c.tipo==='pizza_salgada');
    createRoot(document.getElementById('root')).render(modo==='impressoras'?<Impressoras onMudanca={()=>{}}/>:modo==='pedido'?<Pizza sabores={pizza.sabores} tamanhos={c.tamanhos.filter(t=>t.ativo&&t.codigo!=='unico')} bordas={c.bordas} adicionais={c.adicionais} politicaMeioAMeio="proporcional" bordaChargeMode="por_pizza" onAdicionar={async()=>true}/>:<Cardapio/>);
  ` }, bundle: true, write: false, format: "iife", platform: "browser", jsx: "automatic", preserveSymlinks: true, define: { "process.env.NODE_ENV": '"production"' } }).outputFiles[0].text;
  const navegador = await chromium.launch({ channel: "chrome", headless: true });
  try {
    const pagina = await navegador.newPage();
    const erros = [];
    pagina.on("pageerror", e => erros.push(e.message));
    await pagina.addInitScript((menu) => {
      window.menuTeste = menu;
      window.chamadasTeste = [];
      const ok = (dado) => ({ ok: true, dado });
      window.castelinho = {
        cardapio: {
          buscar: async () => structuredClone(menu),
          criarProduto: async input => {
            window.chamadasTeste.push(input);
            menu.categorias.find(c => c.id === input.categoriaId).produtos.push({ id: 99999, categoriaId: input.categoriaId, nome: input.nome, descricao: null, ativo: true, disponivelHoje: true, precos: [{ tamanhoId: menu.tamanhos.find(t => t.codigo === "unico").id, precoCentavos: input.precoCentavos }] });
            return ok(99999);
          },
          atualizarTamanho: async input => { window.chamadasTeste.push(input); Object.assign(menu.tamanhos.find(t => t.id === input.id), input); return ok(); },
        },
        configuracoes: { buscarPrecificacao: async () => ({ politicaMeioAMeio: "proporcional", bordaChargeMode: "por_pizza", taxaServicoPercentual: 10 }) },
        bairros: { listar: async () => [] },
        relatorios: { historicoPrecos: async () => [] },
        impressoras: {
          listar: async () => [],
          listarWindows: async () => [{ nome: "Daruma DR700 Spooler", descricao: "Daruma DR700 Spooler", padrao: false, status: 0 }],
          listarPortasSeriais: async () => [{ caminho: "COM4", fabricante: "USB Serial Port" }],
          salvar: async input => { window.chamadasTeste.push(input); return { ...input, id: 1, ativa: true }; },
          testar: async destino => { window.chamadasTeste.push({ teste: destino }); return ok({ impresso: true }); },
        },
      };
    }, cardapio);
    await pagina.route("https://castelinho.test/**", route => route.fulfill({ contentType: "text/html", body: `<html><body><div id="root"></div><script>${bundle.replace(/<\/script/gi, "<\\/script")}</script></body></html>` }));
    await pagina.goto("https://castelinho.test/?tela=cardapio");
    await pagina.getByRole("button", { name: "+ Novo produto", exact: true }).first().click();
    await pagina.getByLabel("Nome do produto").fill("Bebida criada pela interface");
    await pagina.getByLabel("Preço de venda (R$)").fill("8,50");
    await pagina.getByRole("button", { name: "Adicionar", exact: true }).first().click();
    await expect(pagina.getByText("Bebida criada pela interface", { exact: true })).toBeVisible();
    assert.equal(await pagina.evaluate(() => window.chamadasTeste[0].precoCentavos), 850);
    const linha = pagina.locator("#tamanhos form").first();
    await linha.getByLabel("Nome do tamanho").fill("Pequena personalizada");
    await linha.getByLabel("Até quantos sabores").selectOption("1");
    await linha.getByRole("button", { name: "Salvar tamanho", exact: true }).click();
    await expect(pagina.getByText("Pequena personalizada", { exact: true }).first()).toBeVisible();
    assert.equal(await pagina.evaluate(() => window.chamadasTeste.at(-1).maxSabores), 1);
    console.log("Interface: cadastro de bebida com preco e personalizacao de tamanhos OK.");
    await pagina.goto("https://castelinho.test/?tela=impressoras");
    const caixa = pagina.getByTestId("impressora-card-caixa");
    await caixa.getByLabel("Impressora instalada no Windows").selectOption("Daruma DR700 Spooler");
    await caixa.getByRole("button", { name: "Salvar e testar impressão", exact: true }).click();
    await expect(caixa.getByText("Teste enviado à fila do Windows. Confira o papel na impressora.")).toBeVisible();
    assert.deepEqual(await pagina.evaluate(() => window.chamadasTeste[0]), { destino: "caixa", nome: "Caixa e cliente", tipoConexao: "windows", nomeWindows: "Daruma DR700 Spooler", papelMm: 80 });
    console.log("Interface: selecao da Daruma e envio de teste com dispositivo simulado OK.");
    await pagina.goto("https://castelinho.test/?tela=pedido");
    const sabor = nome => pagina.getByRole("button").filter({ has: pagina.getByText(nome, { exact: true }) });
    await sabor("Mussarela").click();
    await sabor("Calabresa").click();
    await expect(sabor("Portuguesa")).toBeDisabled();
    await expect(pagina.getByRole("button", { name: /^Catupiry/ })).toHaveCount(0);
    await pagina.getByRole("button", { name: /^Grande/ }).click();
    await sabor("Mussarela").click();
    await sabor("Calabresa").click();
    await sabor("Portuguesa").click();
    await expect(sabor("Argentina")).toBeDisabled();
    console.log("Interface: limites de dois/tres sabores e bordas aguardando preco OK.");
    assert.deepEqual(erros, []);
    await pagina.emulateMedia({ media: "print" });
    await pagina.setViewportSize({ width: 680, height: 1123 });
    await pagina.setContent(fs.readFileSync("docs/MANUAL-INSTALACAO-E-DUVIDAS.html", "utf8"));
    console.log("Altura das paginas do manual (mm):", await pagina.locator("section.page").evaluateAll(nodes => nodes.map(n => Math.round(n.getBoundingClientRect().height / 96 * 25.4))));
  } finally {
    await navegador.close();
    const alvo = path.resolve(temporario);
    assert.ok(alvo.startsWith(path.resolve(os.tmpdir()) + path.sep) && path.basename(alvo).startsWith("castelinho-interface-"));
    fs.rmSync(alvo, { recursive: true, force: true });
  }
}

main().catch(e => { console.error(e); process.exitCode = 1; });
