import { useEffect, useState } from "react";
import type { BairroTaxa, Cliente, Endereco } from "@castelinho/shared";
import { formatCentavos } from "../lib/shared-runtime";
import { useNavegacaoStore } from "../store/useNavegacaoStore";
import { Banner, Button, Card, EmptyState, Field, PageHeader, Select, TextArea, TextInput } from "../components/ui";

interface FormCliente {
  nome: string;
  telefone: string;
  email: string;
  observacoes: string;
}

const FORM_VAZIO: FormCliente = { nome: "", telefone: "", email: "", observacoes: "" };

export default function ClientesScreen(): JSX.Element {
  const fecharClientes = useNavegacaoStore((s) => s.fecharClientes);

  const [termo, setTermo] = useState("");
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [buscando, setBuscando] = useState(false);

  const [selecionado, setSelecionado] = useState<Cliente | null>(null);
  const [formCliente, setFormCliente] = useState<FormCliente>(FORM_VAZIO);
  const [salvandoCliente, setSalvandoCliente] = useState(false);
  const [mensagemCliente, setMensagemCliente] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);

  const [criandoNovo, setCriandoNovo] = useState(false);
  const [novoCliente, setNovoCliente] = useState({ nome: "", telefone: "" });
  const [salvandoNovo, setSalvandoNovo] = useState(false);
  const [erroNovo, setErroNovo] = useState<string | null>(null);

  const [enderecos, setEnderecos] = useState<Endereco[]>([]);
  const [bairros, setBairros] = useState<BairroTaxa[]>([]);
  const [adicionandoEndereco, setAdicionandoEndereco] = useState(false);
  const [novoEndereco, setNovoEndereco] = useState({ bairroTaxaId: "", endereco: "", complemento: "", referencia: "" });
  const [salvandoEndereco, setSalvandoEndereco] = useState(false);
  const [erroEndereco, setErroEndereco] = useState<string | null>(null);

  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false);
  const [excluindoCliente, setExcluindoCliente] = useState(false);

  async function buscar(): Promise<void> {
    setBuscando(true);
    const lista = await window.castelinho.clientes.buscar(termo);
    setClientes(lista);
    setBuscando(false);
  }

  useEffect(() => {
    buscar();
    window.castelinho.bairros.listar().then((lista) => setBairros(lista.filter((b) => b.ativo)));
  }, []);

  async function selecionar(cliente: Cliente): Promise<void> {
    setSelecionado(cliente);
    setFormCliente({
      nome: cliente.nome,
      telefone: cliente.telefone,
      email: cliente.email ?? "",
      observacoes: cliente.observacoes ?? "",
    });
    setMensagemCliente(null);
    setAdicionandoEndereco(false);
    setErroEndereco(null);
    setConfirmandoExclusao(false);
    const lista = await window.castelinho.clientes.listarEnderecos(cliente.id);
    setEnderecos(lista);
  }

  async function excluirCliente(): Promise<void> {
    if (!selecionado) return;
    setExcluindoCliente(true);
    const resultado = await window.castelinho.clientes.excluir(selecionado.id);
    setExcluindoCliente(false);
    if (!resultado.ok) {
      setMensagemCliente({ tipo: "erro", texto: resultado.mensagem });
      return;
    }
    setConfirmandoExclusao(false);
    setSelecionado(null);
    buscar();
  }

  async function salvarCliente(): Promise<void> {
    if (!selecionado) return;
    setSalvandoCliente(true);
    setMensagemCliente(null);
    const resultado = await window.castelinho.clientes.atualizar(selecionado.id, {
      nome: formCliente.nome,
      telefone: formCliente.telefone,
      email: formCliente.email.trim() || undefined,
      observacoes: formCliente.observacoes.trim() || undefined,
    });
    setSalvandoCliente(false);
    if (!resultado.ok) {
      setMensagemCliente({ tipo: "erro", texto: resultado.mensagem });
      return;
    }
    setSelecionado(resultado.dado);
    setMensagemCliente({ tipo: "ok", texto: "Salvo." });
    buscar();
    setTimeout(() => setMensagemCliente(null), 2000);
  }

  async function criarNovoCliente(): Promise<void> {
    setErroNovo(null);
    if (novoCliente.nome.trim().length === 0 || novoCliente.telefone.trim().length === 0) {
      setErroNovo("Informe nome e telefone.");
      return;
    }
    setSalvandoNovo(true);
    const resultado = await window.castelinho.clientes.criar(novoCliente);
    setSalvandoNovo(false);
    if (!resultado.ok) {
      setErroNovo(resultado.mensagem);
      return;
    }
    setCriandoNovo(false);
    setNovoCliente({ nome: "", telefone: "" });
    await buscar();
    await selecionar(resultado.dado);
  }

  async function adicionarEndereco(): Promise<void> {
    if (!selecionado) return;
    setErroEndereco(null);
    if (novoEndereco.endereco.trim().length === 0) {
      setErroEndereco("Informe o endereço.");
      return;
    }
    setSalvandoEndereco(true);
    const resultado = await window.castelinho.clientes.criarEndereco({
      clienteId: selecionado.id,
      bairroTaxaId: novoEndereco.bairroTaxaId ? Number(novoEndereco.bairroTaxaId) : undefined,
      endereco: novoEndereco.endereco,
      complemento: novoEndereco.complemento || undefined,
      referencia: novoEndereco.referencia || undefined,
    });
    setSalvandoEndereco(false);
    if (!resultado.ok) {
      setErroEndereco(resultado.mensagem);
      return;
    }
    setNovoEndereco({ bairroTaxaId: "", endereco: "", complemento: "", referencia: "" });
    setAdicionandoEndereco(false);
    const lista = await window.castelinho.clientes.listarEnderecos(selecionado.id);
    setEnderecos(lista);
  }

  return (
    <div className="flex h-full flex-col bg-neutral-50">
      <PageHeader title="Buscar e cadastrar clientes" onVoltar={fecharClientes} />

      <div className="flex flex-1 overflow-hidden">
        <div className="flex w-96 flex-col border-r border-neutral-200 bg-white">
          <div className="border-b border-neutral-200 p-4">
            <div className="flex gap-2">
              <TextInput
                value={termo}
                onChange={(e) => setTermo(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && buscar()}
                placeholder="Buscar por nome ou telefone"
                className="flex-1"
              />
              <Button onClick={buscar} disabled={buscando}>
                {buscando ? "…" : "Buscar"}
              </Button>
            </div>
            <Button
              variant="link"
              size="sm"
              className="mt-2"
              onClick={() => {
                setCriandoNovo((atual) => !atual);
                setErroNovo(null);
              }}
            >
              {criandoNovo ? "Cancelar" : "+ Novo cliente"}
            </Button>

            {criandoNovo && (
              <div className="mt-2 space-y-2 rounded-xl bg-neutral-50 p-3">
                {erroNovo && <p className="text-xs text-red-700">{erroNovo}</p>}
                <TextInput
                  value={novoCliente.nome}
                  onChange={(e) => setNovoCliente({ ...novoCliente, nome: e.target.value })}
                  placeholder="Nome"
                  className="h-10"
                />
                <TextInput
                  value={novoCliente.telefone}
                  onChange={(e) => setNovoCliente({ ...novoCliente, telefone: e.target.value })}
                  placeholder="Telefone"
                  className="h-10"
                />
                <Button variant="secondary" className="w-full" onClick={criarNovoCliente} disabled={salvandoNovo}>
                  {salvandoNovo ? "Salvando…" : "Cadastrar"}
                </Button>
              </div>
            )}
          </div>

          <ul className="flex-1 overflow-y-auto">
            {clientes.length === 0 && (
              <li className="p-4 text-sm text-neutral-500">Nenhum cliente encontrado.</li>
            )}
            {clientes.map((cliente) => (
              <li key={cliente.id}>
                <button
                  type="button"
                  onClick={() => selecionar(cliente)}
                  className={`w-full border-b border-neutral-100 px-4 py-3 text-left transition hover:bg-neutral-50 ${
                    selecionado?.id === cliente.id ? "bg-red-50" : ""
                  }`}
                >
                  <p className="font-semibold text-neutral-800">{cliente.nome}</p>
                  <p className="text-xs text-neutral-500">{cliente.telefone}</p>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <main className="flex-1 overflow-y-auto p-6">
          {!selecionado ? (
            <p className="text-neutral-500">Selecione um cliente na lista, ou cadastre um novo.</p>
          ) : (
            <div className="mx-auto max-w-xl space-y-6">
              <Card>
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-base font-bold tracking-tight text-neutral-800">Dados do cliente</h2>
                  {confirmandoExclusao ? (
                    <span className="inline-flex items-center gap-2 text-xs">
                      <span className="text-neutral-500">Excluir este cliente?</span>
                      <button
                        type="button"
                        onClick={excluirCliente}
                        disabled={excluindoCliente}
                        className="font-semibold text-red-600 hover:underline disabled:opacity-50"
                      >
                        {excluindoCliente ? "Excluindo…" : "Sim"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmandoExclusao(false)}
                        className="text-neutral-500 hover:underline"
                      >
                        Não
                      </button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmandoExclusao(true)}
                      className="text-xs text-neutral-400 hover:text-red-600"
                    >
                      Excluir cliente
                    </button>
                  )}
                </div>
                {mensagemCliente && (
                  <Banner tone={mensagemCliente.tipo === "erro" ? "error" : "success"} className="mb-3">
                    {mensagemCliente.texto}
                  </Banner>
                )}
                <div className="space-y-3">
                  <Field label="Nome">
                    <TextInput
                      value={formCliente.nome}
                      onChange={(e) => setFormCliente({ ...formCliente, nome: e.target.value })}
                    />
                  </Field>
                  <Field label="Telefone">
                    <TextInput
                      value={formCliente.telefone}
                      onChange={(e) => setFormCliente({ ...formCliente, telefone: e.target.value })}
                    />
                  </Field>
                  <Field label="E-mail (opcional)">
                    <TextInput
                      value={formCliente.email}
                      onChange={(e) => setFormCliente({ ...formCliente, email: e.target.value })}
                    />
                  </Field>
                  <Field label="Observações (opcional)">
                    <TextArea
                      value={formCliente.observacoes}
                      onChange={(e) => setFormCliente({ ...formCliente, observacoes: e.target.value })}
                      rows={2}
                    />
                  </Field>
                  <Button variant="secondary" onClick={salvarCliente} disabled={salvandoCliente}>
                    {salvandoCliente ? "Salvando…" : "Salvar"}
                  </Button>
                </div>
              </Card>

              <Card>
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-base font-bold tracking-tight text-neutral-800">Endereços</h2>
                  <Button
                    variant="link"
                    size="sm"
                    onClick={() => {
                      setAdicionandoEndereco((atual) => !atual);
                      setErroEndereco(null);
                    }}
                  >
                    {adicionandoEndereco ? "Cancelar" : "+ Novo endereço"}
                  </Button>
                </div>

                {enderecos.length === 0 && !adicionandoEndereco && (
                  <EmptyState>Nenhum endereço cadastrado.</EmptyState>
                )}

                <ul className="mb-3 space-y-2">
                  {enderecos.map((endereco) => (
                    <li key={endereco.id} className="rounded-xl bg-neutral-50 p-3 text-sm">
                      <p className="font-medium text-neutral-800">
                        {endereco.endereco}
                        {endereco.bairroNome ? ` — ${endereco.bairroNome}` : ""}
                      </p>
                      {endereco.complemento && <p className="text-neutral-600">{endereco.complemento}</p>}
                      {endereco.referencia && <p className="text-neutral-500">Ref: {endereco.referencia}</p>}
                    </li>
                  ))}
                </ul>

                {adicionandoEndereco && (
                  <div className="space-y-2 rounded-xl bg-neutral-50 p-3">
                    {erroEndereco && <p className="text-xs text-red-700">{erroEndereco}</p>}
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
                    <Button variant="secondary" className="w-full h-10" onClick={adicionarEndereco} disabled={salvandoEndereco}>
                      {salvandoEndereco ? "Salvando…" : "Adicionar endereço"}
                    </Button>
                  </div>
                )}
              </Card>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
