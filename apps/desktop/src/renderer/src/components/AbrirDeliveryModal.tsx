import { useEffect, useState } from "react";
import type { BairroTaxa, Cliente, Endereco, PedidoDeSempre } from "@castelinho/shared";
import { formatCentavos } from "../lib/shared-runtime";
import { useComandaStore } from "../store/useComandaStore";
import { Banner, Button, Field, Select, TextInput } from "./ui";

interface AbrirDeliveryModalProps {
  onFechar: () => void;
  onAberto: (comandaId: number) => void;
}

/**
 * Abre uma comanda delivery já com cliente e endereço vinculados (seção 5.5):
 * busca por telefone primeiro ("o de sempre"), cadastra na hora se for
 * cliente novo, e deixa escolher um endereço salvo ou cadastrar um novo —
 * a taxa do bairro escolhido é congelada na comanda pelo backend.
 */
export default function AbrirDeliveryModal({ onFechar, onAberto }: AbrirDeliveryModalProps): JSX.Element {
  const abrirDelivery = useComandaStore((s) => s.abrirDelivery);
  const adicionarPizza = useComandaStore((s) => s.adicionarPizza);
  const adicionarProduto = useComandaStore((s) => s.adicionarProduto);

  const [bairros, setBairros] = useState<BairroTaxa[]>([]);
  const [telefone, setTelefone] = useState("");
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

  async function buscar(): Promise<void> {
    if (telefone.trim().length === 0) return;
    setBuscando(true);
    setErro(null);
    const encontrado = await window.castelinho.clientes.buscarPorTelefone(telefone);
    setCliente(encontrado);
    setBuscou(true);

    if (encontrado) {
      const [lista, deSempre] = await Promise.all([
        window.castelinho.clientes.listarEnderecos(encontrado.id),
        window.castelinho.clientes.buscarPedidoDeSempre(encontrado.id),
      ]);
      setEnderecos(lista);
      setEnderecoSelecionadoId(lista[0]?.id ?? "novo");
      setPedidoDeSempre(deSempre);
    } else {
      setEnderecos([]);
      setEnderecoSelecionadoId("novo");
      setPedidoDeSempre(null);
    }
    setBuscando(false);
  }

  /** "O de sempre" (seção 6, item 4) — abre a comanda e já lança de uma vez a combinação que mais se repete pra esse cliente. */
  async function abrirComPedidoDeSempre(): Promise<void> {
    if (!cliente || !pedidoDeSempre || typeof enderecoSelecionadoId !== "number") return;

    setErro(null);
    setEnviando(true);
    const comandaId = await abrirDelivery(cliente.id, enderecoSelecionadoId);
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
    const comandaId = await abrirDelivery(clienteId, enderecoId);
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
          <h2 className="text-lg font-bold text-neutral-800">Novo pedido delivery</h2>
          <button type="button" onClick={onFechar} className="text-neutral-400 hover:text-neutral-600">
            ✕
          </button>
        </header>

        <div className="space-y-4 p-5">
          {erro && <Banner tone="error">{erro}</Banner>}

          <Field label="Telefone do cliente">
            <div className="flex gap-2">
              <TextInput
                value={telefone}
                onChange={(e) => {
                  setTelefone(e.target.value);
                  setBuscou(false);
                }}
                onKeyDown={(e) => e.key === "Enter" && buscar()}
                placeholder="(11) 90000-0000"
                className="flex-1"
              />
              <Button onClick={buscar} disabled={buscando || telefone.trim().length === 0}>
                {buscando ? "Buscando…" : "Buscar"}
              </Button>
            </div>
          </Field>

          {buscou && (
            <>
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
                    {enviando ? "Abrindo…" : "Pedir o de sempre"}
                  </Button>
                </div>
              )}

              {!cliente && (
                <div>
                  <Banner tone="warning" className="mb-2">
                    Cliente novo — informe o nome pra cadastrar.
                  </Banner>
                  <TextInput
                    value={nomeNovoCliente}
                    onChange={(e) => setNomeNovoCliente(e.target.value)}
                    placeholder="Nome do cliente"
                  />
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

              <Button variant="secondary" className="h-12 w-full text-base" onClick={confirmar} disabled={enviando}>
                {enviando ? "Abrindo…" : "Abrir comanda"}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
