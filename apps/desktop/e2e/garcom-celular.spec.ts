import {mkdtempSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {_electron as electron,chromium,expect,test,type Browser} from '@playwright/test';
import {configurarPin} from './configurarPin';

test('garçom em celular HTTP adiciona pizza e bebida, envia ao computador e libera a mesa sem apagar a conta',async()=>{
  test.setTimeout(90000);
  const entry=join(__dirname,'..','out','main','index.js');expect(existsSync(entry)).toBe(true);
  const env={...process.env};delete env.ELECTRON_RUN_AS_NODE;
  const profile=mkdtempSync(join(tmpdir(),'castelinho-garcom-'));
  const app=await electron.launch({args:[entry,'--user-data-dir='+profile],env});
  let browser:Browser|undefined;
  try{
    const pc=await app.firstWindow();await pc.waitForLoadState('domcontentloaded');
    for(const digit of ['1','0','1','0'])await pc.getByRole('button',{name:digit,exact:true}).click();
    await pc.getByRole('button',{name:'Entrar',exact:true}).click();await configurarPin(pc);
    await expect(pc.getByText('Mapa de mesas')).toBeVisible();
    const {porta}=await pc.evaluate(()=>window.castelinho.configuracoes.buscarServidor());
    const mesas=await pc.evaluate(()=>window.castelinho.mesas.listar());const mesa=mesas[0]!;
    browser=await chromium.launch();const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
    await phone.addInitScript(()=>Object.defineProperty(Crypto.prototype,'randomUUID',{value:undefined,configurable:true}));
    const errors:string[]=[];phone.on('pageerror',error=>errors.push(error.message));
    await phone.goto(`http://localhost:${porta}/display/?tela=garcom`);
    await phone.getByLabel('PIN',{exact:true}).fill('835729');await phone.getByRole('button',{name:'Entrar',exact:true}).click();
    await phone.getByRole('button',{name:new RegExp('^Mesa '+mesa.numero+'\\b')}).click();
    await phone.getByRole('button',{name:'Adicionar pizza',exact:true}).click();
    await phone.getByRole('button',{name:/^Mussarela/}).click();
    const addPizza=phone.getByRole('button',{name:'+ Adicionar pizza',exact:true});await addPizza.scrollIntoViewIfNeeded();await expect(addPizza).toBeEnabled();await addPizza.click();
    await phone.getByRole('button',{name:'Adicionar bebida / produto',exact:true}).click();
    await phone.getByRole('button',{name:/^\+ Adicionar/}).first().click();
    await expect(phone.getByText('Rodada: 2 item(ns)')).toBeVisible();
    await pc.getByRole('button',{name:new RegExp('^Mesa '+mesa.numero+'\\b')}).click();
    await expect(pc.getByText('Itens do pedido',{exact:true})).toBeVisible();
    phone.once('dialog',dialog=>dialog.accept());
    await phone.getByRole('button',{name:/Enviar pedido.*cozinha/}).click();
    await expect(phone.getByText(/Pedido lançado/)).toBeVisible({timeout:20000});
    await expect(pc.getByText('Novo pedido da mesa '+mesa.numero,{exact:true})).toBeVisible({timeout:15000});
    await expect(pc.getByRole('button',{name:'Cancelar',exact:true})).toHaveCount(2);
    const comanda=await pc.evaluate(id=>window.castelinho.comandas.buscarAbertaPorMesa(id),mesa.id);expect(comanda).not.toBeNull();
    phone.once('dialog',dialog=>dialog.accept());await phone.getByRole('button',{name:'Liberar mesa',exact:true}).click();
    await expect(phone.getByText(/mantida no balcão/)).toBeVisible();
    const preservada=await pc.evaluate(id=>window.castelinho.comandas.buscarComItens(id),comanda!.id);
    expect(preservada.tipo).toBe('balcao');expect(preservada.itens).toHaveLength(2);expect(preservada.status).toBe('aberta');
    expect(errors).toEqual([]);
  }finally{await browser?.close();await app.close();}
});
