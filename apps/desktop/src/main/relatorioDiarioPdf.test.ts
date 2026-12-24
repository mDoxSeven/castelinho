import {it,expect,vi} from 'vitest';
import {openDatabase,relatorioDiario} from '@castelinho/db';
vi.mock('electron',()=>({app:{getAppPath:()=>process.cwd()+'/apps/desktop'},BrowserWindow:class{}}));
import {htmlRelatorioDiario} from './relatorioDiarioPdf';
it('inclui contagem por tamanho, produtos e sabores no PDF enviado por email',()=>{
  const db=openDatabase(':memory:');
  try{
    const dados=relatorioDiario(db,'2026-11-25');
    dados.itensVendidos.pizzasPorTamanho=[{tamanhoId:1,tamanhoNome:'Pequena',quantidade:8,totalCentavos:40000},{tamanhoId:2,tamanhoNome:'Média',quantidade:5,totalCentavos:30000}];
    const html=htmlRelatorioDiario(dados,'logo-de-teste');
    expect(html).toContain('Pizzas vendidas por tamanho');expect(html).toContain('Pequena — 8 un.');expect(html).toContain('Média — 5 un.');
    expect(html).toContain('Bebidas e produtos vendidos');expect(html).toContain('Sabores por tamanho');
    dados.itensVendidos.pizzasPorTamanho[0]!.tamanhoNome='<script>alert(1)</script>';
    expect(htmlRelatorioDiario(dados,'logo-de-teste')).not.toContain('<script>');
  }finally{db.close();}
});
