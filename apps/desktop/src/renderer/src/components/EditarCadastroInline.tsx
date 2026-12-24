import { useState } from "react";
import { Button, TextInput } from "./ui";

export default function EditarCadastroInline({tipo,id,nome,descricao,onSalvo}:{tipo:"sabor"|"produto"|"borda"|"adicional"|"categoria";id:number;nome:string;descricao?:string|null;onSalvo:()=>void}):JSX.Element {
  const [aberto,setAberto]=useState(false),[valor,setValor]=useState(nome),[texto,setTexto]=useState(descricao??""),[erro,setErro]=useState(""),[salvando,setSalvando]=useState(false);
  if(!aberto) return <span><span>{nome}</span><button className="ml-2 text-xs font-normal text-castelinho-vermelho hover:underline" type="button" onClick={()=>{setValor(nome);setTexto(descricao??"");setAberto(true);}}>Editar</button></span>;
  return <span className="inline-flex max-w-lg flex-wrap items-center gap-2 font-normal">
    <TextInput aria-label="Nome do cadastro" value={valor} onChange={e=>setValor(e.target.value)} />
    {(tipo==="sabor"||tipo==="produto")&&<TextInput aria-label="Ingredientes ou descrição" placeholder="Ingredientes ou descrição" value={texto} onChange={e=>setTexto(e.target.value)} />}
    <Button size="sm" disabled={salvando||!valor.trim()} onClick={async()=>{setSalvando(true);setErro("");try{const r=await window.castelinho.cardapio.editarItem(tipo,id,valor,texto);if(r.ok){setAberto(false);onSalvo();}else setErro(r.mensagem);}catch{setErro("Não foi possível salvar. Tente novamente.");}finally{setSalvando(false);}}}>Salvar</Button>
    <Button size="sm" variant="ghost" onClick={()=>setAberto(false)}>Cancelar</Button>{erro&&<span role="alert" className="text-xs text-red-600">{erro}</span>}
  </span>;
}
