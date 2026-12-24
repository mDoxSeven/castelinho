const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const cp = require('node:child_process');
const assert = require('node:assert/strict');
const esbuild = require('esbuild');
const { chromium, expect } = require('@playwright/test');

async function main() {
  const temporario = fs.mkdtempSync(path.join(os.tmpdir(), 'castelinho-pedidos-ui-'));
  const arquivoMenu = path.join(temporario, 'menu.json');
  cp.execFileSync(path.resolve('node_modules/electron/dist/electron.exe'), ['-e',
    `const fs=require('fs'),m=require(${JSON.stringify(path.resolve('packages/db/dist/index.js'))});const db=m.openDatabase(':memory:');m.aplicarCardapioCastelinho(db);fs.writeFileSync(${JSON.stringify(arquivoMenu)},JSON.stringify(m.buscarCardapio(db)));db.close();`],
    { env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' }, windowsHide: true, timeout: 60000 });
  const menu = JSON.parse(fs.readFileSync(arquivoMenu, 'utf8'));
  menu.precificacao = { politicaMeioAMeio: 'proporcional', bordaChargeMode: 'por_pizza', taxaServicoPercentual: 10 };
  const bundle = esbuild.buildSync({ stdin: { resolveDir: process.cwd(), loader: 'tsx', contents: `
    import React from 'react';import {createRoot} from 'react-dom/client';
    import Garcom from './apps/display/src/screens/GarcomScreen';
    import Delivery from './apps/desktop/src/renderer/src/components/AbrirDeliveryModal';
    import Pagamento from './apps/desktop/src/renderer/src/components/FecharContaModal';
    import Cancelamento from './apps/desktop/src/renderer/src/components/CancelarPedidoModal';
    const modo=new URL(location.href).searchParams.get('tela');
    createRoot(document.getElementById('root')).render(modo==='delivery'?<Delivery onFechar={()=>{}} onAberto={()=>{}}/>:modo==='pagamento'?<Pagamento comandaId={100} totalCentavos={5000} taxaServicoPercentualSugerida={10} onFechar={()=>{}} onFechado={()=>{}}/>:modo==='cancelar'?<Cancelamento comandaId={100} onFechar={()=>{}} onCancelado={()=>{window.cancelado=true;}}/>:<Garcom sinalAtualizacao={0}/>);
  ` }, bundle: true, write: false, format: 'iife', platform: 'browser', jsx: 'automatic', preserveSymlinks: true, define: { 'process.env.NODE_ENV': '"production"' } }).outputFiles[0].text;
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const erros = [], envios = [];
    page.on('console', msg => { if(msg.type()==='error') console.error('Navegador:',msg.text()); });
    page.on('pageerror', (e) => { erros.push(e.message); console.error('Erro JavaScript:',e.message); });
    await page.addInitScript(() => {
      localStorage.setItem('castelinho.garcom.sessao', JSON.stringify({ token: 'sessao-teste', usuario: { id: 1, nome: 'Garçom teste' } }));
      window.chamadasTeste = [];
      const ok = (dado) => ({ ok: true, dado });
      window.castelinho = {
        bairros: { listar: async () => [] },
        clientes: {
          buscar: async (termo) => { window.chamadasTeste.push({ busca: termo }); return [{ id: 11, nome: 'Marcos Silva', telefone: '11999990001' }, { id: 12, nome: 'Marcos Souza', telefone: '11999990002' }]; },
          listarEnderecos: async (id) => { window.chamadasTeste.push({ enderecosCliente: id }); return [{ id: id + 100, clienteId: id, endereco: id === 11 ? 'Rua Silva, 1' : 'Rua Souza, 2', bairroTaxaId: null }]; },
          buscarPedidoDeSempre: async () => null,
        },
        caixa: { buscarAberta: async () => ({ id: 1 }) },
        comandas: {
          sugerirUpsell: async () => null,
          fechar: async (input) => { window.chamadasTeste.push(input); return ok({ totalDevidoCentavos: 5500, pagamentos: input.pagamentos, impressao: input.imprimirComprovante ? { impresso: true } : undefined }); },
          cancelar: async (id, motivo) => { window.chamadasTeste.push({ comandaId: id, motivo }); return ok(); },
        },
      };
    });
    const comanda = { id: 100, tipo: 'mesa', mesaId: 1, status: 'aberta', itens: [], totalCentavos: 0 };
    let liberarEnvio;
    await page.route('http://castelinho.test/**', async (route) => {
      const url = new URL(route.request().url());
      const json = (data) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(data) });
      if (url.pathname === '/api/cardapio') return json(menu);
      if (url.pathname === '/api/garcom/mesas') return json({ mesas: [{ id: 1, numero: 1, status: 'livre' }], comandas: [] });
      if (url.pathname === '/api/garcom/mesas/1/abrir') return json(comanda);
      if (url.pathname === '/api/garcom/comandas/100/itens') {
        envios.push(route.request().postDataJSON());
        await new Promise((resolve) => { liberarEnvio = resolve; });
        return json({ comanda, impressao: { impresso: true } });
      }
      if (url.pathname.startsWith('/api/')) throw new Error('API inesperada: ' + url.pathname);
      return route.fulfill({ contentType: 'text/html', body: `<html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>.hidden{display:none}button,input,select{min-height:35px}body{margin:0}</style></head><body><div id="root"></div><script>${bundle.replace(/<\/script/gi, '<\\/script')}</script></body></html>` });
    });
    await page.goto('http://castelinho.test/?tela=garcom');
    try { await page.getByRole('button', { name: /^Mesa 1/ }).click({timeout:15000}); } catch(e) { console.error(await page.locator('body').innerText()); throw e; }
    await page.getByRole('button', { name: /^Calabresa/ }).first().click();
    await page.getByRole('button', { name: 'Adicionar bebida / produto', exact: true }).click();
    await page.getByRole('button', { name: /^\+ Adicionar/ }).first().click();
    await page.getByRole('button', { name: /Enviar pedido à cozinha/ }).click();
    await expect(page.getByText(/Há uma pizza em montagem/)).toBeVisible();
    assert.equal(envios.length, 0, 'Não pode enviar só a bebida esquecendo a pizza em montagem');
    await page.getByRole('button', { name: 'Adicionar pizza', exact: true }).click();
    await page.getByRole('button', { name: '+ Adicionar pizza', exact: true }).click();
    await expect(page.getByText('Rodada: 2 item(ns)')).toBeVisible();
    page.once('dialog', (dialog) => dialog.accept());
    await page.getByRole('button', { name: /Enviar pedido à cozinha/ }).click();
    await expect(page.getByRole('button', { name: 'Enviando…', exact: true })).toBeDisabled();
    assert.equal(envios.length, 1);
    assert.equal(envios[0].itens.length, 2);
    assert.deepEqual(envios[0].itens.map((i) => i.tipo).sort(), ['pizza', 'produto']);
    liberarEnvio();
    await expect(page.getByText('Pedido lançado e impresso na cozinha.')).toBeVisible();
    await expect(page.getByText(/Rodada:/)).toHaveCount(0);
    console.log('Garçom: preserva pizza ao trocar categoria, bloqueia envio incompleto e envia pizza + bebida juntas.');

    await page.goto('http://castelinho.test/?tela=delivery');
    await page.getByPlaceholder('Ex.: Marcos ou (11) 90000-0000').fill('Marcos');
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(page.getByRole('button', { name: /Marcos Silva/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Marcos Souza/ })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Continuar para os itens' })).toBeDisabled();
    await page.getByRole('button', { name: /Marcos Souza/ }).click();
    await expect(page.getByRole('option', { name: 'Rua Souza, 2' })).toHaveCount(1);
    assert.deepEqual(await page.evaluate(() => window.chamadasTeste), [{ busca: 'Marcos' }, { enderecosCliente: 12 }]);
    console.log('Delivery: lista homônimos e carrega somente os endereços do cliente escolhido.');

    await page.goto('http://castelinho.test/?tela=pagamento');
    const impressao = page.getByLabel('Imprimir comprovante ao confirmar pagamento');
    await expect(impressao).not.toBeChecked();
    await page.getByRole('button', { name: 'Confirmar pagamento', exact: true }).click();
    await expect(page.getByText('Pagamento registrado sem imprimir comprovante.')).toBeVisible();
    assert.equal(await page.evaluate(() => window.chamadasTeste[0].imprimirComprovante), false);
    await page.goto('http://castelinho.test/?tela=pagamento');
    await page.getByLabel('Imprimir comprovante ao confirmar pagamento').check();
    await page.getByRole('button', { name: 'Confirmar pagamento', exact: true }).click();
    await expect(page.getByText('Comprovante enviado à impressora do caixa.')).toBeVisible();
    assert.equal(await page.evaluate(() => window.chamadasTeste[0].imprimirComprovante), true);
    console.log('Pagamento: sem impressão por padrão, impressão apenas por escolha do operador.');

    await page.goto('http://castelinho.test/?tela=cancelar');
    await expect(page.getByRole('button', { name: 'Confirmar exclusão' })).toBeDisabled();
    await page.getByLabel('Motivo da exclusão').fill('Pedido duplicado');
    await page.getByRole('button', { name: 'Confirmar exclusão' }).click();
    await expect.poll(() => page.evaluate(() => window.cancelado)).toBe(true);
    assert.deepEqual(await page.evaluate(() => window.chamadasTeste), [{ comandaId: 100, motivo: 'Pedido duplicado' }]);
    assert.deepEqual(erros, []);
    console.log('Cancelamento: exige motivo e funciona em diálogo próprio do aplicativo. Nenhum erro de JavaScript.');
  } finally {
    await browser.close();
    const destino = path.resolve(temporario);
    if (!destino.startsWith(path.resolve(os.tmpdir()) + path.sep) || !path.basename(destino).startsWith('castelinho-pedidos-ui-')) throw new Error('Destino temporário inválido');
    fs.rmSync(destino, { recursive: true, force: true });
  }
}
main().catch((erro) => { console.error(erro); process.exitCode = 1; });
