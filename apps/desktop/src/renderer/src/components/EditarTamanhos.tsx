import { useState } from "react";
import type { Tamanho } from "@castelinho/shared";
import { Banner,Button,Card,Field,TextInput,Select } from "./ui";

function Linha({t,onSalvo}:{t:Tamanho;onSalvo:()=>void}):JSX.Element {
  const [nome,setNome]=useState(t.nome),[fatias,setFatias]=useState(String(t.fatias??"")),[max,setMax]=useState(t.maxSabores??4),[ativo,setAtivo]=useState(t.ativo!==false),[erro,setErro]=useState(""),[salvando,setSalvando]=useState(false);
  return <form className="grid items-end gap-3 rounded-xl bg-neutral-50 p-4 sm:grid-cols-[1fr_100px_120px_auto_auto]" onSubmit={async e=>{e.preventDefault();setSalvando(true);setErro("");try{const r=await window.castelinho.cardapio.atualizarTamanho({id:t.id,nome,fatias:fatias?Number(fatias):undefined,maxSabores:max,ativo});if(r.ok)onSalvo();else setErro(r.mensagem);}catch{setErro("Não foi possível salvar o tamanho.");}finally{setSalvando(false);}}}>
    <Field label="Nome do tamanho"><TextInput value={nome} onChange={e=>setNome(e.target.value)} required/></Field>
    <Field label="Fatias"><TextInput type="number" min={1} max={100} value={fatias} onChange={e=>setFatias(e.target.value)}/></Field>
    <Field label="Até quantos sabores"><Select value={max} onChange={e=>setMax(Number(e.target.value))}>{[1,2,3,4].map(n=><option key={n} value={n}>{n} {n===1?"sabor":"sabores"}</option>)}</Select></Field>
    <label className="mb-3 flex gap-2 text-sm"><input type="checkbox" checked={ativo} onChange={e=>setAtivo(e.target.checked)}/>À venda</label>
    <Button type="submit" variant="secondary" disabled={salvando}>{salvando?"Salvando…":"Salvar tamanho"}</Button>
    {erro&&<Banner tone="error" className="sm:col-span-5">{erro}</Banner>}
  </form>;
}
export default function EditarTamanhos({tamanhos,onSalvo}:{tamanhos:Tamanho[];onSalvo:()=>void}):JSX.Element {
  return <Card id="tamanhos" tabIndex={-1} className="mb-8"><h2 className="text-base font-bold">Editar tamanhos de pizza</h2><p className="mb-4 text-sm text-neutral-500">Altere o nome, as fatias e o limite de sabores. Desmarque “À venda” para suspender um tamanho. Os preços ficam na tabela de cada sabor.</p><div className="space-y-3">{tamanhos.filter(t=>t.codigo!=="unico").map(t=><Linha key={`${t.id}-${t.nome}-${t.fatias}-${t.maxSabores}-${t.ativo}`} t={t} onSalvo={onSalvo}/>)}</div></Card>;
}
