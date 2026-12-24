import {it,expect,vi} from 'vitest';
import {criarChaveCarrinho} from './chaveCarrinho';
it('adiciona itens em HTTP sem depender de crypto.randomUUID e sem repetir chaves',()=>{
  vi.stubGlobal('crypto',undefined);
  try{const chaves=Array.from({length:100},()=>criarChaveCarrinho());expect(new Set(chaves).size).toBe(100);expect(chaves.every(chave=>chave.length>0)).toBe(true);}
  finally{vi.unstubAllGlobals();}
});
