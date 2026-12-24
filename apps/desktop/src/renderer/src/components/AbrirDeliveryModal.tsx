import { LuX } from "react-icons/lu";
import { useEffect, useRef, useState } from "react";
import type { BairroTaxa, Cliente, Endereco, PedidoDeSempre } from "@castelinho/shared";
import { formatCentavos } from "../lib/shared-runtime";
import { useComandaStore } from "../store/useComandaStore";
import { Banner, Button, Field, Select, TextInput } from "./ui";

interface AbrirDeliveryModalProps {
  comandaId?: number;
  onFechar: () => void;
  onAberto: (comandaId: number) => void;
}

/**
 * Abre uma comanda delivery já com cliente e endereço vinculados (seção 5.5):
 * busca por telefone primeiro ("o de sempre"), cadastra na hora se for
 * cliente novo, e deixa escolher um endereço salvo ou cadastrar um novo —
 * a taxa do bairro escolhido é congelada na comanda pelo backend.
 */
export default function AbrirDeliveryModal({ comandaId: pedidoExistenteId, onFechar, onAberto }: AbrirDeliveryModalProps): JSX.Element {
  const abrirDelivery = useComandaStore((s) => s.abrirDelivery);
  const adicionarPizza = useComandaStore((s) => s.adicionarPizza);
  const adicionarProduto = useComandaStore((s) => s.adicionarProduto);

  const [bairros, setBairros] = useState<BairroTaxa[]>([]);
  const [telefone, setTelefone] = useState("");
  const [termoBusca, setTermoBusca] = useState("");
  const [encontrados, setEncontrados] = useState<Cliente[]>([]);
  const [novoCliente, setNovoCliente] = useState(false);
  const consulta = useRef(0);
  const [buscando, setBuscando] = useState(false);
  const [buscou, setBuscou] = useState(false);
  const [cliente, setCliente] = useState<Cliente | null>(null);
  const [nomeNovoCliente, setNomeNovoCliente] = useState("");
  const [enderecos, setEnderecos] = useState<Endereco[]>([]);
  const [enderecoSelecionadoId, setEnderecoSelecionadoId] = useState<number | "novo" | null>(null);
  const [novoEndereco, setNovoEndereco] = useState({ bairroTaxaId: "", endereco: "", complemento: "", referencia: "" });
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [pedidoDeSempre, setPedidoDeSempre] = useState<PedidoDeSempre | null>(null);

  useEffect(() => {
    window.castelinho.bairros.listar().then((lista) => setBairros(lista.filter((b) => b.ativo)));
  }, []);

  async function abrirOuVincular(clienteId: number, enderecoId: number): Promise<number | null> {
    if (pedidoExistenteId == null) return abrirDelivery(clienteId, enderecoId);
    try {
      const resultado = await window.castelinho.comandas.vincularCliente(pedidoExistenteId, clienteId, enderecoId);
      if (!resultado.ok) { setErro(resultado.mensagem); return null; }
      await useComandaStore.getState().carregar(pedidoExistenteId);
      return pedidoExistenteId;
    } catch {
      setErro("Falha ao vincular o cliente. Tente novamente.");
      return null;
    }
  }

  async function buscar(): Promise<void> {
    if (termoBusca.trim().length === 0) return;
    const numero = ++consulta.current;
    setBuscando(true);
    setErro(null);
    setCliente(null); setEnderecos([]); setEnderecoSelecionadoId(null); setPedidoDeSempre(null); setNovoCliente(false);
    try {
      const lista = await window.castelinho.clientes.buscar(termoBusca.trim());
      if (numero !== consulta.current) return;
      setEncontrados(lista); setBuscou(true);
    } catch {
      if (numero === consulta.current) setErro("Não foi possível buscar os clientes.");
    } finally { if (numero === consulta.current) setBuscando(false); }
  }

  async function selecionarCliente(encontrado: Cliente): Promise<void> {
    const numero = ++consulta.current;
    setBuscando(true); setErro(null); setEnderecos([]); setEnderecoSelecionadoId(null); setPedidoDeSempre(null);
    setCliente(encontrado);
    setTelefone(encontrado.telefone);
    try {
      const [lista, deSempre] = await Promise.all([
        window.castelinho.clientes.listarEnderecos(encontrado.id),
        window.castelinho.clientes.buscarPedidoDeSempre(encontrado.id),
      ]);
      if (numero !== consulta.current) return;
      setEnderecos(lista);
      setEnderecoSelecionadoId(lista[0]?.id ?? "novo");
      setPedidoDeSempre(deSempre);
    } catch { if (numero === consulta.current) setErro("Não foi possível carregar os endereços. Selecione o cliente novamente."); }
    finally { if (numero === consulta.current) setBuscando(false); }
  }

  /** "O de sempre" (seção 6, item 4) — abre a comanda e já lança de uma vez a combinação que mais se repete pra esse cliente. */
  async function abrirComPedidoDeSempre(): Promise<void> {
    if (!cliente || !pedidoDeSempre || typeof enderecoSelecionadoId !== "number") return;

    setErro(null);
    setEnviando(true);
    const comandaId = await abrirOuVincular(cliente.id, enderecoSelecionadoId);
    if (comandaId == null) {
      setEnviando(false);
      return;
    }
    for (const item of pedidoDeSempre.itens) {
      if (item.tipo === "pizza") {
        await adicionarPizza({
          tamanhoId: item.tamanhoId,
          saborIds: item.saborIds,
          bordaId: item.bordaId,
          adicionalIds: item.adicionalIds,
        });
      } else {
        await adicionarProduto({
          produtoId: item.produtoId,
          tamanhoId: item.tamanhoId,
          quantidade: item.quantidade,
          adicionalIds: item.adicionalIds,
        });
      }
    }
    setEnviando(false);
    onAberto(comandaId);
  }

  async function confirmar(): Promise<void> {
    setErro(null);
    if (buscando || enviando || enderecoSelecionadoId == null || (!cliente && !novoCliente)) return;
    if (!cliente && telefone.replace(/\D/g, "").length < 10) { setErro("Informe o telefone com DDD do novo cliente."); return; }
    if (enderecoSelecionadoId === "novo" && !novoEndereco.endereco.trim()) { setErro("Informe o endereço."); return; }

    let clienteId = cliente?.id;
    if (clienteId == null) {
      if (nomeNovoCliente.trim().length === 0) {
        setErro("Informe o nome do cliente.");
        return;
      }
      setEnviando(true);
      const resultadoCliente = await window.castelinho.clientes.criar({ nome: nomeNovoCliente, telefone });
      if (!resultadoCliente.ok) {
        setEnviando(false);
        setErro(resultadoCliente.mensagem);
        return;
      }
      clienteId = resultadoCliente.dado.id;
      setCliente(resultadoCliente.dado);
      setNovoCliente(false);
    }

    let enderecoId: number;
    if (enderecoSelecionadoId === "novo") {
      if (novoEndereco.endereco.trim().length === 0) {
        setErro("Informe o endereço.");
        return;
      }
      setEnviando(true);
      const resultadoEndereco = await window.castelinho.clientes.criarEndereco({
        clienteId,
        bairroTaxaId: novoEndereco.bairroTaxaId ? Number(novoEndereco.bairroTaxaId) : undefined,
        endereco: novoEndereco.endereco,
        complemento: novoEndereco.complemento || undefined,
        referencia: novoEndereco.referencia || undefined,
      });
      if (!resultadoEndereco.ok) {
        setEnviando(false);
        setErro(resultadoEndereco.mensagem);
        return;
      }
      enderecoId = resultadoEndereco.dado.id;
    } else {
      enderecoId = enderecoSelecionadoId!;
    }

    setEnviando(true);
    const comandaId = await abrirOuVincular(clienteId, enderecoId);
    setEnviando(false);
    if (comandaId != null) onAberto(comandaId);
  }

  const taxaSelecionada =
    enderecoSelecionadoId === "novo"
      ? bairros.find((b) => b.id === Number(novoEndereco.bairroTaxaId))?.taxaCentavos
      : enderecos.find((e) => e.id === enderecoSelecionadoId)?.bairroTaxaId != null
        ? bairros.find((b) => b.id === enderecos.find((e) => e.id === enderecoSelecionadoId)?.bairroTaxaId)
            ?.taxaCentavos
        : undefined;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/50 p-4 backdrop-blur-[2px]">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl">
        <header className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
          <h2 className="text-lg font-bold text-neutral-800">{pedidoExistenteId != null ? "Vincular cliente ao pedido" : "Fazer pedido para entrega"}</h2>
          <button type="button" onClick={onFechar} aria-label="Fechar" className="text-neutral-400 hover:text-neutral-600">
            <LuX aria-hidden className="h-5 w-5" />
          </button>
        </header>

        <div className="space-y-4 p-5">
          {erro && <Banner tone="error">{erro}</Banner>}

          <Field label="Nome ou telefone do cliente">
            <div className="flex gap-2">
              <TextInput
                value={termoBusca}
                disabled={enviando}
                onChange={(e) => {
                  ++consulta.current;
                  setTermoBusca(e.target.value);
                  setBuscando(false); setCliente(null); setEnderecos([]); setEnderecoSelecionadoId(null); setEncontrados([]); setNovoCliente(false);
                  setBuscou(false);
                }}
                onKeyDown={(e) => e.key === "Enter" && buscar()}
                placeholder="Ex.: Marcos ou (11) 90000-0000"
                className="flex-1"
              />
              <Button onClick={buscar} disabled={buscando || enviando || termoBusca.trim().length === 0}>
                {buscando ? "Buscando…" : "Buscar"}
              </Button>
            </div>
          </Field>

          {buscou && (
            <>
              <div className="space-y-2">
                {encontrados.map((item) => <button key={item.id} type="button" disabled={buscando || enviando} onClick={() => { setNovoCliente(false); void selecionarCliente(item); }} className={`block w-full rounded-lg border p-3 text-left ${cliente?.id === item.id ? "border-emerald-600 bg-emerald-50" : "border-neutral-200"}`}>
                  <strong>{item.nome}</strong><span className="ml-2 text-sm text-neutral-500">{item.telefone}</span>
                </button>)}
                {!encontrados.length && <p className="text-sm text-neutral-500">Nenhum cliente encontrado.</p>}
                <Button variant="ghost" disabled={buscando || enviando} onClick={() => { ++consulta.current; setNovoCliente(true); setCliente(null); setEnderecos([]); setPedidoDeSempre(null); setEnderecoSelecionadoId("novo"); setTelefone(/^\+?[\d\s()\-]+$/.test(termoBusca) ? termoBusca : ""); setNomeNovoCliente(/\p{L}/u.test(termoBusca) ? termoBusca : ""); }}>Cadastrar novo cliente</Button>
              </div>
              {cliente && (
                <Banner tone="success">
                  Cliente encontrado: <strong>{cliente.nome}</strong>
                </Banner>
              )}

              {cliente && pedidoDeSempre && typeof enderecoSelecionadoId === "number" && (
                <div className="flex items-center justify-between gap-3 rounded-xl bg-amber-50 px-4 py-3 ring-1 ring-inset ring-amber-100">
                  <div>
                    <p className="text-sm font-semibold text-amber-900">O de sempre</p>
                    <p className="text-xs text-amber-700">
                      {pedidoDeSempre.itens.length} {pedidoDeSempre.itens.length === 1 ? "item" : "itens"} · pedido
                      repetido {pedidoDeSempre.vezes}x
                    </p>
                  </div>
                  <Button variant="secondary" size="sm" onClick={abrirComPedidoDeSempre} disabled={enviando}>
                    {enviando ? "Abrindo…" : "Repetir pedido habitual"}
                  </Button>
                </div>
              )}

              {novoCliente && !cliente && (
                <div>
                  <Banner tone="warning" className="mb-2">
                    Cliente novo — informe o nome pra cadastrar.
                  </Banner>
                  <TextInput
                    value={nomeNovoCliente}
                    onChange={(e) => setNomeNovoCliente(e.target.value)}
                    placeholder="Nome do cliente"
                  />
                  <TextInput value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="Telefone com DDD" className="mt-2" />
                </div>
              )}

              {enderecos.length > 0 && (
                <Field label="Endereço salvo">
                  <Select
                    value={String(enderecoSelecionadoId)}
                    onChange={(e) =>
                      setEnderecoSelecionadoId(e.target.value === "novo" ? "novo" : Number(e.target.value))
                    }
                  >
                    {enderecos.map((endereco) => (
                      <option key={endereco.id} value={endereco.id}>
                        {endereco.endereco}
                        {endereco.bairroNome ? ` — ${endereco.bairroNome}` : ""}
                      </option>
                    ))}
                    <option value="novo">+ Novo endereço</option>
                  </Select>
                </Field>
              )}

              {enderecoSelecionadoId === "novo" && (
                <div className="space-y-2 rounded-xl bg-neutral-50 p-3">
                  <Field label="Bairro">
                    <Select
                      value={novoEndereco.bairroTaxaId}
                      onChange={(e) => setNovoEndereco({ ...novoEndereco, bairroTaxaId: e.target.value })}
                      className="h-10"
                    >
                      <option value="">Sem taxa de entrega</option>
                      {bairros.map((bairro) => (
                        <option key={bairro.id} value={bairro.id}>
                          {bairro.nome} — {formatCentavos(bairro.taxaCentavos)}
                        </option>
                      ))}
                    </Select>
                  </Field>
                  <TextInput
                    value={novoEndereco.endereco}
                    onChange={(e) => setNovoEndereco({ ...novoEndereco, endereco: e.target.value })}
                    placeholder="Endereço (rua, número)"
                    className="h-10"
                  />
                  <TextInput
                    value={novoEndereco.complemento}
                    onChange={(e) => setNovoEndereco({ ...novoEndereco, complemento: e.target.value })}
                    placeholder="Complemento (opcional)"
                    className="h-10"
                  />
                  <TextInput
                    value={novoEndereco.referencia}
                    onChange={(e) => setNovoEndereco({ ...novoEndereco, referencia: e.target.value })}
                    placeholder="Ponto de referência (opcional)"
                    className="h-10"
                  />
                </div>
              )}

              <p className="text-sm text-neutral-600">
                Taxa de entrega:{" "}
                <strong>{taxaSelecionada != null ? formatCentavos(taxaSelecionada) : "R$ 0,00"}</strong>
              </p>

              <Button variant="secondary" className="h-12 w-full text-base" onClick={confirmar} disabled={enviando || buscando || enderecoSelecionadoId == null || (!cliente && !novoCliente)}>
                {enviando ? "Abrindo…" : "Continuar para os itens"}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
