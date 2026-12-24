import type {
  CardapioCliente,
  Comanda,
  ComandaComItens,
  ComandaPronta,
  ImprimirResultado,
  ItemKds,
  ItemStatus,
  ItemSugeridoInput,
  Mesa,
  StatusPedidoSugerido,
  Usuario,
} from "@castelinho/shared";

export class ErroApi extends Error {
  constructor(mensagem: string, readonly status: number) { super(mensagem); }
}

async function respostaJson<T>(resposta: Response, mensagem: string): Promise<T> {
  const corpo = (await resposta.json().catch(() => ({}))) as { erro?: string };
  if (!resposta.ok) throw new ErroApi(corpo.erro ?? mensagem, resposta.status);
  return corpo as T;
}

function comToken(token: string, init: RequestInit = {}): RequestInit {
  return {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${token}` },
  };
}

export async function buscarKds(token: string): Promise<ItemKds[]> {
  return respostaJson(await fetch("/api/kds", comToken(token)), "Falha ao buscar a fila da cozinha.");
}

export async function loginCozinha(pin: string): Promise<LoginGarcomResposta> {
  return respostaJson(await fetch("/api/kds/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pin }),
  }), "Não foi possível entrar na cozinha.");
}

export async function buscarSenhas(): Promise<ComandaPronta[]> {
  const resposta = await fetch("/api/senhas");
  if (!resposta.ok) throw new Error("Falha ao buscar senhas prontas.");
  return resposta.json();
}

export async function buscarCardapioCliente(): Promise<CardapioCliente> {
  const resposta = await fetch("/api/cardapio");
  if (!resposta.ok) throw new Error("Falha ao buscar o cardápio.");
  return resposta.json();
}

export async function chamarGarcom(mesaId: number, assinatura: string): Promise<void> {
  const resposta = await fetch(`/api/mesas/${mesaId}/chamar-garcom`, {
    method: "POST", headers: { "X-Mesa-Assinatura": assinatura },
  });
  await respostaJson(resposta, "Falha ao chamar o garçom. Tente de novo.");
}

export interface EnviarPedidoSugeridoResposta {
  pedidoId: number;
  totalEstimadoCentavos: number;
}

/** Envia o carrinho montado — fica pendente até a equipe aceitar (seção "pedido via QR"). */
export async function enviarPedidoSugerido(
  mesaId: number,
  itens: ItemSugeridoInput[],
  assinatura: string,
): Promise<EnviarPedidoSugeridoResposta> {
  const resposta = await fetch(`/api/mesas/${mesaId}/pedidos-sugeridos`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Mesa-Assinatura": assinatura },
    body: JSON.stringify({ itens }),
  });
  const corpo = await resposta.json();
  if (!resposta.ok) throw new Error(corpo.erro ?? "Não foi possível enviar o pedido.");
  return corpo;
}

export async function buscarStatusPedidoSugerido(pedidoId: number, assinatura: string): Promise<StatusPedidoSugerido> {
  const resposta = await fetch(`/api/pedidos-sugeridos/${pedidoId}`, { headers: { "X-Mesa-Assinatura": assinatura } });
  if (!resposta.ok) throw new Error("Falha ao consultar o pedido.");
  const corpo = await resposta.json();
  return corpo.status;
}

export async function atualizarStatusItem(token: string, itemId: number, status: ItemStatus): Promise<void> {
  const resposta = await fetch(`/api/kds/itens/${itemId}/status`, comToken(token, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  }));
  await respostaJson(resposta, "Falha ao atualizar o status do item.");
}

export interface LoginGarcomResposta {
  token: string;
  expiraEm: string;
  usuario: Usuario;
}

export async function loginGarcom(pin: string): Promise<LoginGarcomResposta> {
  const resposta = await fetch("/api/garcom/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pin }),
  });
  return respostaJson(resposta, "Não foi possível entrar.");
}

export async function logoutGarcom(token: string): Promise<void> {
  await fetch("/api/garcom/logout", comToken(token, { method: "POST" }));
}

export interface MesasGarcomResposta {
  mesas: Mesa[];
  comandas: Comanda[];
}

export async function buscarMesasGarcom(token: string): Promise<MesasGarcomResposta> {
  const resposta = await fetch("/api/garcom/mesas", comToken(token));
  return respostaJson(resposta, "Não foi possível carregar as mesas.");
}

export async function abrirMesaGarcom(token: string, mesaId: number): Promise<ComandaComItens> {
  const resposta = await fetch(`/api/garcom/mesas/${mesaId}/abrir`, comToken(token, { method: "POST" }));
  return respostaJson(resposta, "Não foi possível abrir a mesa.");
}

export async function buscarComandaGarcom(token: string, comandaId: number): Promise<ComandaComItens> {
  const resposta = await fetch(`/api/garcom/comandas/${comandaId}`, comToken(token));
  return respostaJson(resposta, "Não foi possível carregar a comanda.");
}

export interface LancarPedidoGarcomResposta {
  comanda: ComandaComItens;
  impressao: ImprimirResultado;
}

export async function lancarPedidoGarcom(
  token: string,
  comandaId: number,
  itens: ItemSugeridoInput[],
): Promise<LancarPedidoGarcomResposta> {
  const resposta = await fetch(
    `/api/garcom/comandas/${comandaId}/itens`,
    comToken(token, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itens }),
    }),
  );
  return respostaJson(resposta, "Não foi possível enviar o pedido.");
}

export async function cancelarItemGarcom(
  token: string,
  comandaId: number,
  itemId: number,
  motivo: string,
): Promise<ComandaComItens> {
  const resposta = await fetch(
    `/api/garcom/comandas/${comandaId}/itens/${itemId}/cancelar`,
    comToken(token, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ motivo }),
    }),
  );
  return respostaJson(resposta, "Não foi possível cancelar o item.");
}

export async function liberarMesaGarcom(token:string,mesaId:number,comandaId:number):Promise<{mesa:Mesa;comandaBalcaoId:number|null}>{
  return respostaJson(await fetch('/api/garcom/mesas/'+mesaId+'/liberar',comToken(token,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({comandaId})})),'Não foi possível liberar a mesa.');
}
