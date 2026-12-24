import { useEffect,useState } from "react";
import { LuPrinter,LuRefreshCw } from "react-icons/lu";
import type { DestinoImpressora,Impressora,ImpressoraWindows,PortaSerialEncontrada,SalvarImpressoraInput } from "@castelinho/shared";
import { Banner,Button,Card,Field,Select,TextInput } from "./ui";

const DESTINOS: Array<[DestinoImpressora,string,string]> = [["cozinha","Cozinha","Pedidos para preparo"],["caixa","Caixa e cliente","Contas, recibos e relatórios"],["entrega","Entregas","Via do entregador"]];

function Configuracao({destino,titulo,ajuda,configurada,windows,seriais,onSalvo}:{destino:DestinoImpressora;titulo:string;ajuda:string;configurada?:Impressora;windows:ImpressoraWindows[];seriais:PortaSerialEncontrada[];onSalvo:()=>void}):JSX.Element {
  const [tipo,setTipo]=useState(configurada?.tipoConexao??"windows"),[nomeWindows,setNomeWindows]=useState(configurada?.nomeWindows??""),[papel,setPapel]=useState<58|80>(configurada?.papelMm??80),[host,setHost]=useState(configurada?.host??""),[porta,setPorta]=useState(String(configurada?.porta??9100)),[com,setCom]=useState(configurada?.caminhoSerial??""),[baud,setBaud]=useState(configurada?.baudRate??9600),[ocupado,setOcupado]=useState(false),[mensagem,setMensagem]=useState(""),[erro,setErro]=useState(false);
  const [buscandoRede,setBuscandoRede]=useState(false),[redes,setRedes]=useState<string[]>([]);
  async function salvar(testar:boolean):Promise<void> {
    setOcupado(true);setMensagem("");setErro(false);
    try {
      const input:SalvarImpressoraInput=tipo==="windows"?{destino,nome:titulo,tipoConexao:"windows",nomeWindows,papelMm:papel}:tipo==="serial"?{destino,nome:titulo,tipoConexao:"serial",caminhoSerial:com.trim(),baudRate:baud}:{destino,nome:titulo,tipoConexao:"rede",host:host.trim(),porta:Number(porta)};
      await window.castelinho.impressoras.salvar(input);
      if(testar){const r=await window.castelinho.impressoras.testar(destino);if(!r.ok)throw new Error(r.mensagem);if(!r.dado.impresso)throw new Error(r.dado.mensagem);setMensagem(tipo==="windows"?"Teste enviado à fila do Windows. Confira o papel na impressora.":"Teste enviado. Confira o papel na impressora.");}
      else setMensagem("Configuração salva.");
      onSalvo();
    } catch(e){setErro(true);setMensagem(e instanceof Error?e.message:"Não foi possível configurar a impressora.");}
    finally{setOcupado(false);}
  }
  return <Card data-testid={`impressora-card-${destino}`}><h3 className="font-bold">{titulo}</h3><p className="mb-3 text-xs text-neutral-500">{ajuda}</p>
    <Field label="Como a impressora está conectada"><Select value={tipo} onChange={e=>setTipo(e.target.value as typeof tipo)}><option value="windows">Impressora do Windows / USB</option><option value="rede">Rede — IP</option><option value="serial">Porta COM / Bluetooth</option></Select></Field>
    {tipo==="windows"?<div className="mt-3 space-y-3"><Field label="Impressora instalada no Windows"><Select value={nomeWindows} onChange={e=>setNomeWindows(e.target.value)}><option value="">Selecione a impressora</option>{nomeWindows&&!windows.some(p=>p.nome===nomeWindows)&&<option value={nomeWindows}>{nomeWindows} — não encontrada agora</option>}{windows.map(p=><option key={p.nome} value={p.nome}>{p.descricao}{p.padrao?" (padrão)":""}</option>)}</Select></Field>
      <Field label="Largura da bobina"><Select value={papel} onChange={e=>setPapel(Number(e.target.value) as 58|80)}><option value={80}>80 mm</option><option value={58}>58 mm</option></Select></Field>
      <p className="text-xs text-neutral-500">Para a Daruma, selecione “Daruma DR700 Spooler”. O driver do Windows controla a porta USB/COM, o corte e a gaveta.</p>
    </div>:tipo==="rede"?<div className="mt-3 space-y-3">
      <Button variant="secondary" disabled={buscandoRede||ocupado} onClick={async()=>{setBuscandoRede(true);setMensagem("");setErro(false);try{const achadas=await window.castelinho.impressoras.escanearRede();setRedes(achadas.map(p=>p.host));if(!achadas.length)setMensagem("Nenhuma impressora encontrada na rede. Você pode informar o IP abaixo.");}catch{setErro(true);setMensagem("Não foi possível procurar na rede. Informe o IP manualmente.");}finally{setBuscandoRede(false);}}}>{buscandoRede?"Procurando na rede…":"Procurar na rede"}</Button>
      {!!redes.length&&<Field label="Impressoras encontradas na rede"><Select value={redes.includes(host)?host:""} onChange={e=>setHost(e.target.value)}><option value="">Selecione um IP</option>{redes.map(ip=><option key={ip} value={ip}>{ip}</option>)}</Select></Field>}
      <Field label="IP da impressora"><TextInput value={host} onChange={e=>setHost(e.target.value)} placeholder="192.168.0.50"/></Field><Field label="Porta de rede"><TextInput inputMode="numeric" value={porta} onChange={e=>setPorta(e.target.value)}/></Field><p className="text-xs text-neutral-500">Para impressoras com comandos ESC/POS pela rede.</p></div>:<div className="mt-3 space-y-3">
      <Field label="Portas COM encontradas"><Select value={seriais.some(p=>p.caminho===com)?com:""} onChange={e=>setCom(e.target.value)}><option value="">Selecione ou informe abaixo</option>{seriais.map(p=><option key={p.caminho} value={p.caminho}>{p.caminho}{p.fabricante?` — ${p.fabricante}`:""}</option>)}</Select></Field>
      <Field label="Porta COM"><TextInput value={com} onChange={e=>setCom(e.target.value)} placeholder="Ex.: COM4"/></Field>
      <Field label="Velocidade da conexão"><Select value={baud} onChange={e=>setBaud(Number(e.target.value))}>{[1200,2400,4800,9600,19200,38400,57600,115200,230400].map(n=><option key={n} value={n}>{n} baud</option>)}</Select></Field>
      <p className="text-xs text-neutral-500">Use os parâmetros do autoteste da impressora. Este modo envia ESC/POS diretamente; prefira o driver Windows para a Daruma DR700.</p>
    </div>}
    <div className="mt-4 grid gap-2"><Button variant="secondary" disabled={ocupado} onClick={()=>void salvar(false)}>Salvar configuração</Button><Button disabled={ocupado} onClick={()=>void salvar(true)}><LuPrinter aria-hidden className="mr-2"/>{ocupado?"Aguarde…":"Salvar e testar impressão"}</Button></div>
    {mensagem&&<Banner tone={erro?"error":"success"} className="mt-3">{mensagem}</Banner>}
  </Card>;
}

export default function ConfigurarImpressoras({onMudanca}:{onMudanca:()=>void}):JSX.Element {
  const [salvas,setSalvas]=useState<Impressora[]>([]),[windows,setWindows]=useState<ImpressoraWindows[]>([]),[seriais,setSeriais]=useState<PortaSerialEncontrada[]>([]),[ocupado,setOcupado]=useState(false),[erro,setErro]=useState("");
  const carregar=()=>window.castelinho.impressoras.listar().then(setSalvas);
  async function descobrir():Promise<void>{setOcupado(true);setErro("");const r=await Promise.allSettled([window.castelinho.impressoras.listarWindows(),window.castelinho.impressoras.listarPortasSeriais()]);if(r[0].status==="fulfilled")setWindows(r[0].value);else setErro("Não foi possível listar as impressoras do Windows. Confira o serviço de impressão e tente novamente.");if(r[1].status==="fulfilled")setSeriais(r[1].value);else setErro(e=>e||"Não foi possível detectar as portas COM. Você pode informar a porta manualmente ou usar a impressora instalada no Windows.");setOcupado(false);}
  useEffect(()=>{void carregar();void descobrir();},[]);
  return <section id="impressoras" tabIndex={-1} className="mb-8"><div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-lg font-bold">Configurar e testar impressoras</h2><Button variant="secondary" disabled={ocupado} onClick={()=>void descobrir()}><LuRefreshCw aria-hidden className="mr-2"/>{ocupado?"Procurando…":"Atualizar impressoras"}</Button></div>
    <p className="mb-4 text-sm text-neutral-600">Escolha onde imprimir cada via. Uma mesma impressora pode atender cozinha, caixa e entregas. Impressoras USB aparecem pelo nome instalado no Windows.</p>
    {erro&&<Banner tone="error" className="mb-3">{erro}</Banner>}
    {!ocupado&&!windows.length&&<Banner tone="warning" className="mb-3">Nenhuma impressora foi encontrada no Windows. Confira “Impressoras e scanners”, faça um teste pelo Windows e atualize a lista.</Banner>}
    <div className="grid items-start gap-4 xl:grid-cols-3">{DESTINOS.map(([destino,titulo,ajuda])=>{const configurada=salvas.find(p=>p.destino===destino);return <Configuracao key={`${destino}-${configurada?.id??"nova"}`} destino={destino} titulo={titulo} ajuda={ajuda} configurada={configurada} windows={windows} seriais={seriais} onSalvo={()=>{void carregar();onMudanca();}}/>;})}</div>
  </section>;
}
