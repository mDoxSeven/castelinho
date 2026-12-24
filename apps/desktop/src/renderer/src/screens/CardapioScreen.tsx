import HistoricoPrecos from "../components/HistoricoPrecos";
import EditarCadastroInline from "../components/EditarCadastroInline";
import EditarTamanhos from "../components/EditarTamanhos";
import AtalhosDaTela from "../components/AtalhosDaTela";
import { useEffect, useState, type ReactNode } from "react";
import type { BairroTaxa, BordaChargeMode, ConfiguracoesPrecificacao, PoliticaMeioAMeio } from "@castelinho/shared";
import { reaisParaCentavos } from "../lib/shared-runtime";
import { useCardapioStore } from "../store/useCardapioStore";
import { useNavegacaoStore } from "../store/useNavegacaoStore";
import CampoPrecoEditavel from "../components/CampoPrecoEditavel";
import { Banner, Button, Card, Field, PageHeader, TextInput } from "../components/ui";

type TipoItemCardapio = "sabor" | "produto" | "borda" | "adicional";

const EXCLUIR_POR_TIPO: Record<TipoItemCardapio, (id: number) => Promise<{ ok: boolean; mensagem?: string }>> = {
  sabor: (id) => window.castelinho.cardapio.excluirSabor(id),
  produto: (id) => window.castelinho.cardapio.excluirProduto(id),
  borda: (id) => window.castelinho.cardapio.excluirBorda(id),
  adicional: (id) => window.castelinho.cardapio.excluirAdicional(id),
};

/**
 * Alterna "indisponível hoje" (seção 5.7) — some do cardápio/TV na hora, mas
 * não é exclusão: o item continua cadastrado e volta com o mesmo clique.
 */
function BotaoDisponibilidade({
  disponivel,
  alternando,
  onClick,
}: {
  disponivel: boolean;
  alternando: boolean;
  onClick: () => void;
}): JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={alternando}
      className={`text-xs font-semibold disabled:opacity-50 ${
        disponivel ? "text-neutral-400 hover:text-amber-600" : "text-amber-600 hover:underline"
      }`}
    >
      {alternando ? "…" : disponivel ? "Marcar indisponível hoje" : "Indisponível hoje"}
    </button>
  );
}

/** Botão de excluir com confirmação inline de um clique — sem modal, mas sem excluir sem querer (seção 9). */
function BotaoExcluirItem({
  chave,
  pendente,
  excluindo,
  onPedirConfirmacao,
  onConfirmar,
  onCancelar,
}: {
  chave: string;
  pendente: string | null;
  excluindo: string | null;
  onPedirConfirmacao: () => void;
  onConfirmar: () => void;
  onCancelar: () => void;
}): JSX.Element {
  if (pendente === chave) {
    return (
      <span className="inline-flex items-center gap-1">
        <span className="text-xs text-neutral-500">Excluir?</span>
        <button
          type="button"
          onClick={onConfirmar}
          disabled={excluindo === chave}
          className="text-xs font-semibold text-red-600 hover:underline disabled:opacity-50"
        >
          {excluindo === chave ? "…" : "Sim"}
        </button>
        <button type="button" onClick={onCancelar} className="text-xs text-neutral-500 hover:underline">
          Não
        </button>
      </span>
    );
  }
  return (
    <button type="button" onClick={onPedirConfirmacao} className="text-xs text-neutral-400 hover:text-red-600">
      Excluir
    </button>
  );
}

const POLITICA_OPCOES: Array<{ valor: PoliticaMeioAMeio; titulo: string; descricao: string }> = [
  {
    valor: "maior_valor",
    titulo: "Maior valor",
    descricao: "Cobra o preço do sabor mais caro escolhido na pizza inteira.",
  },
  {
    valor: "media_aritmetica",
    titulo: "Média aritmética",
    descricao: "Soma o preço de cada sabor e divide pela quantidade de sabores.",
  },
  {
    valor: "proporcional",
    titulo: "Proporcional",
    descricao: "Cada sabor paga sua fração (1/N) do próprio preço — hoje dá igual à média.",
  },
];

const BORDA_OPCOES: Array<{ valor: BordaChargeMode; titulo: string; descricao: string }> = [
  { valor: "por_pizza", titulo: "Por pizza", descricao: "Valor único, cobrado uma vez por pizza." },
  { valor: "por_sabor", titulo: "Por sabor", descricao: "Multiplica o valor da borda pelo número de sabores." },
];

function OpcaoCard({
  selecionado,
  titulo,
  descricao,
  onClick,
}: {
  selecionado: boolean;
  titulo: string;
  descricao: string;
  onClick: () => void;
}): JSX.Element {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-2xl border-2 p-4 text-left transition ${
        selecionado
          ? "border-castelinho-vermelho bg-red-50"
          : "border-neutral-200 bg-white hover:border-neutral-300"
      }`}
    >
      <p className="font-semibold text-neutral-800">{titulo}</p>
      <p className="text-xs text-neutral-500">{descricao}</p>
    </button>
  );
}

/** "+ Novo X" recolhido por padrão — expande num formulário inline, sem modal (mesmo espírito da exclusão de um clique). */
function NovoItemExpansivel({
  rotulo,
  children,
  onCancelar,
}: {
  rotulo: string;
  children: (fechar: () => void) => ReactNode;
  onCancelar?: () => void;
}): JSX.Element {
  const [aberto, setAberto] = useState(false);

  function fechar(): void {
    setAberto(false);
    onCancelar?.();
  }

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className="mt-3 text-sm font-semibold text-castelinho-vermelho"
      >
        {rotulo}
      </button>
    );
  }
  return <div className="mt-3 rounded-xl bg-neutral-50 p-3">{children(fechar)}</div>;
}

function NovoSaborForm({ categoriaId, onCriado }: { categoriaId: number; onCriado: () => void }): JSX.Element {
  const [nome, setNome] = useState("");
  const [descricao,setDescricao]=useState("");
  const [precos,setPrecos]=useState<Record<number,string>>({});
  const tamanhos=useCardapioStore(s=>s.cardapio?.tamanhos??[]).filter(t=>t.codigo!=="unico"&&t.ativo!==false);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  return (
    <NovoItemExpansivel rotulo="+ Novo sabor" onCancelar={() => setErro(null)}>
      {(fechar) => (
        <div className="flex flex-wrap items-end gap-2">
          {erro && <p className="w-full text-xs text-red-600">{erro}</p>}
          <Field label="Nome do sabor" className="min-w-[220px] flex-1">
            <TextInput
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Frango com Catupiry"
              className="h-10"
            />
          </Field>
          <Field label="Ingredientes" className="min-w-[220px] flex-1"><TextInput value={descricao} onChange={e=>setDescricao(e.target.value)} placeholder="Ingredientes do sabor"/></Field>
          {tamanhos.map(t=><Field key={t.id} label={`${t.nome} (R$)`} className="w-32"><TextInput inputMode="decimal" value={precos[t.id]??""} onChange={e=>setPrecos({...precos,[t.id]:e.target.value})} placeholder="0,00"/></Field>)}
          <Button
            variant="secondary"
            size="sm"
            className="h-10"
            disabled={salvando}
            onClick={async () => {
              if (nome.trim().length === 0) {
                setErro("Informe o nome do sabor.");
                return;
              }
              setErro(null);
              setSalvando(true);
              let valores: Array<{tamanhoId:number;precoCentavos:number}>;
              try { valores=tamanhos.map(t=>{if(!precos[t.id]?.trim()) throw new Error();return {tamanhoId:t.id,precoCentavos:reaisParaCentavos(precos[t.id]!)};}); }
              catch {setErro("Informe o preço de cada tamanho.");setSalvando(false);return;}
              const resultado = await window.castelinho.cardapio.criarSabor({ categoriaId, nome: nome.trim(), descricao, precos:valores });
              setSalvando(false);
              if (!resultado.ok) {
                setErro(resultado.mensagem);
                return;
              }
              setNome("");
              fechar();
              onCriado();
            }}
          >
            {salvando ? "Salvando…" : "Adicionar"}
          </Button>
          <Button variant="ghost" size="sm" className="h-10" onClick={fechar}>
            Cancelar
          </Button>
        </div>
      )}
    </NovoItemExpansivel>
  );
}

function NovoProdutoForm({ categoriaId, onCriado }: { categoriaId: number; onCriado: () => void }): JSX.Element {
  const [nome, setNome] = useState("");
  const [preco,setPreco]=useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  return (
    <NovoItemExpansivel rotulo="+ Novo produto" onCancelar={() => setErro(null)}>
      {(fechar) => (
        <div className="flex flex-wrap items-end gap-2">
          {erro && <p className="w-full text-xs text-red-600">{erro}</p>}
          <Field label="Nome do produto" className="min-w-[220px] flex-1">
            <TextInput
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Suco de Laranja"
              className="h-10"
            />
          </Field>
          <Field label="Preço de venda (R$)" className="w-40"><TextInput inputMode="decimal" value={preco} onChange={e=>setPreco(e.target.value)} placeholder="Ex.: 6,00"/></Field>
          <Button
            variant="secondary"
            size="sm"
            className="h-10"
            disabled={salvando}
            onClick={async () => {
              if (nome.trim().length === 0) {
                setErro("Informe o nome do produto.");
                return;
              }
              setErro(null);
              setSalvando(true);
              let precoCentavos:number;
              try{if(!preco.trim())throw new Error();precoCentavos=reaisParaCentavos(preco);}catch{setErro("Informe um preço de venda válido.");setSalvando(false);return;}
              const resultado = await window.castelinho.cardapio.criarProduto({ categoriaId, nome: nome.trim(),precoCentavos });
              setSalvando(false);
              if (!resultado.ok) {
                setErro(resultado.mensagem);
                return;
              }
              setNome("");
              setPreco("");
              fechar();
              onCriado();
            }}
          >
            {salvando ? "Salvando…" : "Adicionar"}
          </Button>
          <Button variant="ghost" size="sm" className="h-10" onClick={fechar}>
            Cancelar
          </Button>
        </div>
      )}
    </NovoItemExpansivel>
  );
}

function NovaBordaForm({ onCriado }: { onCriado: () => void }): JSX.Element {
  const [nome, setNome] = useState("");
  const [preco, setPreco] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  return (
    <NovoItemExpansivel rotulo="+ Nova borda" onCancelar={() => setErro(null)}>
      {(fechar) => (
        <div className="flex flex-wrap items-end gap-2">
          {erro && <p className="w-full text-xs text-red-600">{erro}</p>}
          <Field label="Nome" className="min-w-[180px] flex-1">
            <TextInput value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Cheddar" className="h-10" />
          </Field>
          <Field label="Preço (R$)" className="w-28">
            <TextInput
              inputMode="decimal"
              value={preco}
              onChange={(e) => setPreco(e.target.value)}
              placeholder="0,00"
              className="h-10"
            />
          </Field>
          <Button
            variant="secondary"
            size="sm"
            className="h-10"
            disabled={salvando}
            onClick={async () => {
              if (nome.trim().length === 0) {
                setErro("Informe o nome da borda.");
                return;
              }
              let precoCentavos: number;
              try {
                precoCentavos = reaisParaCentavos(preco || "0");
              } catch {
                setErro("Preço inválido.");
                return;
              }
              setErro(null);
              setSalvando(true);
              const resultado = await window.castelinho.cardapio.criarBorda({ nome: nome.trim(), precoCentavos });
              setSalvando(false);
              if (!resultado.ok) {
                setErro(resultado.mensagem);
                return;
              }
              setNome("");
              setPreco("");
              fechar();
              onCriado();
            }}
          >
            {salvando ? "Salvando…" : "Adicionar"}
          </Button>
          <Button variant="ghost" size="sm" className="h-10" onClick={fechar}>
            Cancelar
          </Button>
        </div>
      )}
    </NovoItemExpansivel>
  );
}

function NovoAdicionalForm({ onCriado }: { onCriado: () => void }): JSX.Element {
  const [nome, setNome] = useState("");
  const [preco, setPreco] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  return (
    <NovoItemExpansivel rotulo="+ Novo adicional" onCancelar={() => setErro(null)}>
      {(fechar) => (
        <div className="flex flex-wrap items-end gap-2">
          {erro && <p className="w-full text-xs text-red-600">{erro}</p>}
          <Field label="Nome" className="min-w-[180px] flex-1">
            <TextInput
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder="Ex.: Azeitona extra"
              className="h-10"
            />
          </Field>
          <Field label="Preço (R$)" className="w-28">
            <TextInput
              inputMode="decimal"
              value={preco}
              onChange={(e) => setPreco(e.target.value)}
              placeholder="0,00"
              className="h-10"
            />
          </Field>
          <Button
            variant="secondary"
            size="sm"
            className="h-10"
            disabled={salvando}
            onClick={async () => {
              if (nome.trim().length === 0) {
                setErro("Informe o nome do adicional.");
                return;
              }
              let precoCentavos: number;
              try {
                precoCentavos = reaisParaCentavos(preco || "0");
              } catch {
                setErro("Preço inválido.");
                return;
              }
              setErro(null);
              setSalvando(true);
              const resultado = await window.castelinho.cardapio.criarAdicional({ nome: nome.trim(), precoCentavos });
              setSalvando(false);
              if (!resultado.ok) {
                setErro(resultado.mensagem);
                return;
              }
              setNome("");
              setPreco("");
              fechar();
              onCriado();
            }}
          >
            {salvando ? "Salvando…" : "Adicionar"}
          </Button>
          <Button variant="ghost" size="sm" className="h-10" onClick={fechar}>
            Cancelar
          </Button>
        </div>
      )}
    </NovoItemExpansivel>
  );
}

const TIPO_CATEGORIA_LABEL: Record<"pizza_salgada" | "pizza_doce" | "produto", string> = {
  pizza_salgada: "Pizza salgada",
  pizza_doce: "Pizza doce",
  produto: "Produto (bebida, sobremesa, etc.)",
};

function NovaCategoriaForm({ onCriado }: { onCriado: () => void }): JSX.Element {
  const [nome, setNome] = useState("");
  const [tipo, setTipo] = useState<"pizza_salgada" | "pizza_doce" | "produto">("produto");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-neutral-600">Nova categoria</p>
      {erro && <p className="mb-2 text-xs text-red-600">{erro}</p>}
      <div className="space-y-2">
        <TextInput
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Nome da categoria"
          className="h-10"
        />
        <select
          value={tipo}
          onChange={(e) => setTipo(e.target.value as typeof tipo)}
          className="h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-neutral-800"
        >
          {(Object.keys(TIPO_CATEGORIA_LABEL) as Array<keyof typeof TIPO_CATEGORIA_LABEL>).map((valor) => (
            <option key={valor} value={valor}>
              {TIPO_CATEGORIA_LABEL[valor]}
            </option>
          ))}
        </select>
        <Button
          variant="secondary"
          size="sm"
          className="h-10 w-full"
          disabled={salvando}
          onClick={async () => {
            if (nome.trim().length === 0) {
              setErro("Informe o nome da categoria.");
              return;
            }
            setErro(null);
            setSalvando(true);
            const resultado = await window.castelinho.cardapio.criarCategoria({ nome: nome.trim(), tipo });
            setSalvando(false);
            if (!resultado.ok) {
              setErro(resultado.mensagem);
              return;
            }
            setNome("");
            onCriado();
          }}
        >
          {salvando ? "Salvando…" : "Criar categoria"}
        </Button>
      </div>
    </div>
  );
}

function NovoTamanhoForm({ onCriado }: { onCriado: () => void }): JSX.Element {
  const [nome, setNome] = useState("");
  const [fatias, setFatias] = useState("");
  const [maxSabores,setMaxSabores]=useState(2);
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  return (
    <div>
      <p className="mb-2 text-sm font-semibold text-neutral-600">Novo tamanho</p>
      {erro && <p className="mb-2 text-xs text-red-600">{erro}</p>}
      <div className="space-y-2">
        <TextInput value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Nome (ex.: Gigante)" className="h-10" />
        <TextInput
          inputMode="numeric"
          value={fatias}
          onChange={(e) => setFatias(e.target.value)}
          placeholder="Fatias (opcional)"
          className="h-10"
        />
        <Field label="Máximo de sabores"><TextInput type="number" min={1} max={4} value={maxSabores} onChange={e=>setMaxSabores(Number(e.target.value))}/></Field>
        <Button
          variant="secondary"
          size="sm"
          className="h-10 w-full"
          disabled={salvando}
          onClick={async () => {
            if (nome.trim().length === 0) {
              setErro("Informe o nome do tamanho.");
              return;
            }
            setErro(null);
            setSalvando(true);
            const resultado = await window.castelinho.cardapio.criarTamanho({
              codigo: nome.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_"),
              nome: nome.trim(),
              fatias: fatias.trim() ? Number(fatias) : undefined,
              maxSabores,
            });
            setSalvando(false);
            if (!resultado.ok) {
              setErro(resultado.mensagem);
              return;
            }
            setNome("");
            setFatias("");
            onCriado();
          }}
        >
          {salvando ? "Salvando…" : "Criar tamanho"}
        </Button>
      </div>
    </div>
  );
}

export default function CardapioScreen(): JSX.Element {
  const cardapio = useCardapioStore((s) => s.cardapio);
  const precificacao = useCardapioStore((s) => s.precificacao);
  const recarregar = useCardapioStore((s) => s.recarregar);
  const fecharCardapio = useNavegacaoStore((s) => s.fecharCardapio);

  const [form, setForm] = useState<ConfiguracoesPrecificacao | null>(precificacao);
  const [salvandoPrecificacao, setSalvandoPrecificacao] = useState(false);
  const [mensagemPrecificacao, setMensagemPrecificacao] = useState<string | null>(null);
  const [bairros, setBairros] = useState<BairroTaxa[]>([]);
  const [novoBairroNome, setNovoBairroNome] = useState("");
  const [novoBairroTaxa, setNovoBairroTaxa] = useState("");
  const [salvandoNovoBairro, setSalvandoNovoBairro] = useState(false);
  const [erroBairro, setErroBairro] = useState<string | null>(null);
  const [pendenteExclusao, setPendenteExclusao] = useState<string | null>(null);
  const [excluindo, setExcluindo] = useState<string | null>(null);
  const [erroExclusao, setErroExclusao] = useState<string | null>(null);
  const [alternandoDisponibilidade, setAlternandoDisponibilidade] = useState<string | null>(null);

  useEffect(() => {
    setForm(precificacao);
  }, [precificacao]);

  function carregarBairros(): void {
    window.castelinho.bairros.listar().then(setBairros);
  }

  useEffect(() => {
    carregarBairros();
  }, []);

  async function adicionarBairro(): Promise<void> {
    setErroBairro(null);
    if (novoBairroNome.trim().length === 0) {
      setErroBairro("Informe o nome do bairro.");
      return;
    }
    let taxaCentavos: number;
    try {
      taxaCentavos = reaisParaCentavos(novoBairroTaxa || "0");
    } catch {
      setErroBairro("Valor de taxa inválido.");
      return;
    }
    setSalvandoNovoBairro(true);
    const resultado = await window.castelinho.bairros.salvar({ nome: novoBairroNome.trim(), taxaCentavos });
    setSalvandoNovoBairro(false);
    if (!resultado.ok) {
      setErroBairro(resultado.mensagem);
      return;
    }
    setNovoBairroNome("");
    setNovoBairroTaxa("");
    carregarBairros();
  }

  async function alternarAtivoBairro(bairro: BairroTaxa): Promise<void> {
    await window.castelinho.bairros.definirAtivo(bairro.id, !bairro.ativo);
    carregarBairros();
  }

  async function excluirItem(tipo: TipoItemCardapio, id: number): Promise<void> {
    const chave = `${tipo}:${id}`;
    setErroExclusao(null);
    setExcluindo(chave);
    const resultado = await EXCLUIR_POR_TIPO[tipo](id);
    setExcluindo(null);
    setPendenteExclusao(null);
    if (!resultado.ok) {
      setErroExclusao(resultado.mensagem ?? "Não foi possível excluir.");
      return;
    }
    recarregar();
  }

  async function alternarDisponibilidade(tipo: "sabor" | "produto", id: number, disponivel: boolean): Promise<void> {
    const chave = `${tipo}:${id}`;
    setAlternandoDisponibilidade(chave);
    await window.castelinho.cardapio.definirDisponibilidadeHoje(tipo, id, !disponivel);
    setAlternandoDisponibilidade(null);
    recarregar();
  }

  async function salvarPrecificacao(): Promise<void> {
    if (!form) return;
    setSalvandoPrecificacao(true);
    setMensagemPrecificacao(null);
    const resultado = await window.castelinho.configuracoes.salvarPrecificacao(form);
    setSalvandoPrecificacao(false);
    if (!resultado.ok) {
      setMensagemPrecificacao(resultado.mensagem);
      return;
    }
    setMensagemPrecificacao("Salvo.");
    recarregar();
    setTimeout(() => setMensagemPrecificacao(null), 2000);
  }

  if (!cardapio || !form) {
    return (
      <div className="flex h-full items-center justify-center bg-neutral-50">
        <p className="text-neutral-500">Carregando cardápio…</p>
      </div>
    );
  }

  const tamanhosPizza = cardapio.tamanhos.filter((t) => t.codigo !== "unico" && t.ativo !== false);
  const categoriasPizza = cardapio.categorias.filter((c) => c.tipo !== "produto");
  const categoriasProduto = cardapio.categorias.filter((c) => c.tipo === "produto");

  return (
    <div className="flex h-full flex-col bg-neutral-50">
      <PageHeader title="Editar cardápio" onVoltar={fecharCardapio} />

      <main className="flex-1 overflow-y-auto p-6">
        <AtalhosDaTela atalhos={[
          { id: "precos-pizza", rotulo: "Preço da pizza" },
          { id: "tamanhos", rotulo: "Editar tamanhos e sabores" },
          { id: "bebidas", rotulo: "Editar bebidas e sucos" },
          { id: "bordas", rotulo: "Editar bordas" },
          { id: "adicionais", rotulo: "Editar adicionais" },
          { id: "categorias", rotulo: "Criar categorias e tamanhos" },
          { id: "taxas", rotulo: "Definir taxas de entrega" },
        ]} />
        {erroExclusao && (
          <Banner tone="error" className="mb-4">
            {erroExclusao}
          </Banner>
        )}

        <Card id="precos-pizza" tabIndex={-1} className="mb-8">
          <h2 className="mb-4 text-base font-bold tracking-tight text-neutral-800">Definir preço da pizza meio a meio</h2>

          <p className="mb-2 text-sm font-semibold text-neutral-600">Política de preço</p>
          <div className="mb-5 grid gap-3 sm:grid-cols-3">
            {POLITICA_OPCOES.map((opcao) => (
              <OpcaoCard
                key={opcao.valor}
                selecionado={form.politicaMeioAMeio === opcao.valor}
                titulo={opcao.titulo}
                descricao={opcao.descricao}
                onClick={() => setForm({ ...form, politicaMeioAMeio: opcao.valor })}
              />
            ))}
          </div>

          <p className="mb-2 text-sm font-semibold text-neutral-600">Cobrança de borda/adicional</p>
          <div className="mb-5 grid gap-3 sm:grid-cols-2">
            {BORDA_OPCOES.map((opcao) => (
              <OpcaoCard
                key={opcao.valor}
                selecionado={form.bordaChargeMode === opcao.valor}
                titulo={opcao.titulo}
                descricao={opcao.descricao}
                onClick={() => setForm({ ...form, bordaChargeMode: opcao.valor })}
              />
            ))}
          </div>

          <p className="mb-2 text-sm font-semibold text-neutral-600">Taxa de serviço sugerida no fechamento</p>
          <div className="mb-4 flex items-center gap-2">
            <TextInput
              type="number"
              min={0}
              max={100}
              value={form.taxaServicoPercentual}
              onChange={(e) => setForm({ ...form, taxaServicoPercentual: Number(e.target.value) })}
              className="h-10 w-24"
            />
            <span className="text-sm text-neutral-500">%</span>
          </div>

          <div className="flex items-center gap-3">
            <Button variant="secondary" onClick={salvarPrecificacao} disabled={salvandoPrecificacao}>
              {salvandoPrecificacao ? "Salvando…" : "Salvar"}
            </Button>
            {mensagemPrecificacao && <span className="text-sm text-neutral-600">{mensagemPrecificacao}</span>}
          </div>
        </Card>

        <EditarTamanhos tamanhos={cardapio.tamanhos} onSalvo={recarregar}/>
        {categoriasPizza.map((categoria) => (
          <Card key={categoria.id} className="mb-8 overflow-x-auto">
            <h2 className="mb-4 text-base font-bold tracking-tight text-neutral-800"><EditarCadastroInline tipo="categoria" id={categoria.id} nome={categoria.nome} onSalvo={recarregar}/></h2>
            <table className="w-full min-w-[600px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-neutral-200 text-left text-neutral-500">
                  <th className="py-2 pr-3">Sabor</th>
                  {tamanhosPizza.map((tamanho) => (
                    <th key={tamanho.id} className="px-2 py-2 text-right">
                      {tamanho.nome}
                    </th>
                  ))}
                  <th className="px-2 py-2 text-right" />
                </tr>
              </thead>
              <tbody>
                {categoria.sabores.map((sabor) => {
                  const chave = `sabor:${sabor.id}`;
                  return (
                    <tr key={sabor.id} className="border-b border-neutral-100">
                      <td className="py-2 pr-3 font-medium text-neutral-800">
                        <EditarCadastroInline tipo="sabor" id={sabor.id} nome={sabor.nome} descricao={sabor.descricao} onSalvo={recarregar}/>
                        <p className="mt-1 max-w-sm text-xs font-normal text-neutral-500">{sabor.descricao}</p>
                        {!sabor.disponivelHoje && (
                          <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                            Indisponível hoje
                          </span>
                        )}
                      </td>
                      {tamanhosPizza.map((tamanho) => {
                        const preco = sabor.precos.find((p) => p.tamanhoId === tamanho.id);
                        return (
                          <td key={tamanho.id} className="px-2 py-2 text-right">
                            <CampoPrecoEditavel
                              precoCentavos={preco?.precoCentavos ?? 0}
                              onSalvar={(novo) =>
                                window.castelinho.cardapio
                                  .atualizarPrecoSabor(sabor.id, tamanho.id, novo)
                                  .then((r) => {
                                    if (r.ok) recarregar();
                                    return r;
                                  })
                              }
                            />
                          </td>
                        );
                      })}
                      <td className="py-2 pl-3 text-right">
                        <div className="flex items-center justify-end gap-3">
                          <BotaoDisponibilidade
                            disponivel={sabor.disponivelHoje}
                            alternando={alternandoDisponibilidade === chave}
                            onClick={() => alternarDisponibilidade("sabor", sabor.id, sabor.disponivelHoje)}
                          />
                          <BotaoExcluirItem
                            chave={chave}
                            pendente={pendenteExclusao}
                            excluindo={excluindo}
                            onPedirConfirmacao={() => setPendenteExclusao(chave)}
                            onConfirmar={() => excluirItem("sabor", sabor.id)}
                            onCancelar={() => setPendenteExclusao(null)}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <NovoSaborForm categoriaId={categoria.id} onCriado={recarregar} />
          </Card>
        ))}

        <div id="bebidas" tabIndex={-1}/>
        {categoriasProduto.map((categoria) => (
          <Card key={categoria.id} className="mb-8">
            <h2 className="mb-4 text-base font-bold tracking-tight text-neutral-800">{categoria.nome}</h2>
            <ul className="divide-y divide-neutral-100">
              {categoria.produtos.map((produto) => {
                const preco = produto.precos[0] ?? {tamanhoId:cardapio.tamanhos.find(t=>t.codigo==="unico")!.id,precoCentavos:0};
                const chave = `produto:${produto.id}`;
                return (
                  <li key={produto.id} className="flex items-center justify-between gap-3 py-2">
                    <span className="text-neutral-800">
                      <EditarCadastroInline tipo="produto" id={produto.id} nome={produto.nome} descricao={produto.descricao} onSalvo={recarregar}/>
                      {!produto.disponivelHoje && (
                        <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-700">
                          Indisponível hoje
                        </span>
                      )}
                    </span>
                    <div className="flex items-center gap-3">
                      {preco && (
                        <CampoPrecoEditavel
                          precoCentavos={preco.precoCentavos}
                          onSalvar={(novo) =>
                            window.castelinho.cardapio
                              .atualizarPrecoProduto(produto.id, preco.tamanhoId, novo)
                              .then((r) => {
                                if (r.ok) recarregar();
                                return r;
                              })
                          }
                        />
                      )}
                      <BotaoDisponibilidade
                        disponivel={produto.disponivelHoje}
                        alternando={alternandoDisponibilidade === chave}
                        onClick={() => alternarDisponibilidade("produto", produto.id, produto.disponivelHoje)}
                      />
                      <BotaoExcluirItem
                        chave={chave}
                        pendente={pendenteExclusao}
                        excluindo={excluindo}
                        onPedirConfirmacao={() => setPendenteExclusao(chave)}
                        onConfirmar={() => excluirItem("produto", produto.id)}
                        onCancelar={() => setPendenteExclusao(null)}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
            <NovoProdutoForm categoriaId={categoria.id} onCriado={recarregar} />
          </Card>
        ))}

        <Card id="bordas" tabIndex={-1} className="mb-8">
          <h2 className="mb-4 text-base font-bold tracking-tight text-neutral-800">Bordas</h2>
          <ul className="divide-y divide-neutral-100">
            {cardapio.bordas.map((borda) => {
              const chave = `borda:${borda.id}`;
              return (
                <li key={borda.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-neutral-800"><EditarCadastroInline tipo="borda" id={borda.id} nome={borda.nome} onSalvo={recarregar}/>{borda.precoDefinido===false&&<span className="ml-2 text-xs text-amber-700">Defina o preço para liberar a venda</span>}</span>
                  <div className="flex items-center gap-3">
                    <CampoPrecoEditavel
                      precoCentavos={borda.precoCentavos}
                      onSalvar={(novo) =>
                        window.castelinho.cardapio.atualizarPrecoBorda(borda.id, novo).then((r) => {
                          if (r.ok) recarregar();
                          return r;
                        })
                      }
                    />
                    <BotaoExcluirItem
                      chave={chave}
                      pendente={pendenteExclusao}
                      excluindo={excluindo}
                      onPedirConfirmacao={() => setPendenteExclusao(chave)}
                      onConfirmar={() => excluirItem("borda", borda.id)}
                      onCancelar={() => setPendenteExclusao(null)}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          <NovaBordaForm onCriado={recarregar} />
        </Card>

        <Card id="adicionais" tabIndex={-1} className="mb-8">
          <h2 className="mb-4 text-base font-bold tracking-tight text-neutral-800">Adicionais</h2>
          <ul className="divide-y divide-neutral-100">
            {cardapio.adicionais.map((adicional) => {
              const chave = `adicional:${adicional.id}`;
              return (
                <li key={adicional.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-neutral-800"><EditarCadastroInline tipo="adicional" id={adicional.id} nome={adicional.nome} onSalvo={recarregar}/></span>
                  <div className="flex items-center gap-3">
                    <CampoPrecoEditavel
                      precoCentavos={adicional.precoCentavos}
                      onSalvar={(novo) =>
                        window.castelinho.cardapio.atualizarPrecoAdicional(adicional.id, novo).then((r) => {
                          if (r.ok) recarregar();
                          return r;
                        })
                      }
                    />
                    <BotaoExcluirItem
                      chave={chave}
                      pendente={pendenteExclusao}
                      excluindo={excluindo}
                      onPedirConfirmacao={() => setPendenteExclusao(chave)}
                      onConfirmar={() => excluirItem("adicional", adicional.id)}
                      onCancelar={() => setPendenteExclusao(null)}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
          <NovoAdicionalForm onCriado={recarregar} />
        </Card>

        <Card id="categorias" tabIndex={-1} className="mb-8">
          <h2 className="mb-1 text-base font-bold tracking-tight text-neutral-800">Criar categorias e tamanhos</h2>
          <p className="mb-4 text-xs text-neutral-500">
            Categoria nova entra vazia — os sabores/produtos são cadastrados dentro dela depois, nos cartões acima.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <NovaCategoriaForm onCriado={recarregar} />
            <NovoTamanhoForm onCriado={recarregar} />
          </div>
        </Card>

        <Card id="taxas" tabIndex={-1}>
          <h2 className="mb-1 text-base font-bold tracking-tight text-neutral-800">Definir taxas de entrega</h2>
          <p className="mb-4 text-xs text-neutral-500">
            Mudar a taxa aqui não afeta pedidos delivery já abertos — o valor cobrado fica congelado no
            momento em que o pedido é criado.
          </p>

          {erroBairro && (
            <Banner tone="error" className="mb-3">
              {erroBairro}
            </Banner>
          )}

          <ul className="mb-4 divide-y divide-neutral-100">
            {bairros.map((bairro) => (
              <li key={bairro.id} className="flex items-center justify-between gap-3 py-2">
                <label className="flex flex-1 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={bairro.ativo}
                    onChange={() => alternarAtivoBairro(bairro)}
                    className="h-4 w-4"
                  />
                  <span className={bairro.ativo ? "text-neutral-800" : "text-neutral-400 line-through"}>
                    {bairro.nome}
                  </span>
                </label>
                <CampoPrecoEditavel
                  precoCentavos={bairro.taxaCentavos}
                  onSalvar={(novo) =>
                    window.castelinho.bairros.salvar({ nome: bairro.nome, taxaCentavos: novo }).then((r) => {
                      if (r.ok) carregarBairros();
                      return r.ok ? { ok: true as const } : { ok: false as const, mensagem: r.mensagem };
                    })
                  }
                />
              </li>
            ))}
            {bairros.length === 0 && <p className="text-sm text-neutral-500">Nenhum bairro cadastrado ainda.</p>}
          </ul>

          <div className="flex flex-wrap items-end gap-2 rounded-xl bg-neutral-50 p-3">
            <Field label="Novo bairro" className="flex-1">
              <TextInput
                value={novoBairroNome}
                onChange={(e) => setNovoBairroNome(e.target.value)}
                placeholder="Nome do bairro"
                className="h-10"
              />
            </Field>
            <Field label="Taxa (R$)" className="w-32">
              <TextInput
                inputMode="decimal"
                value={novoBairroTaxa}
                onChange={(e) => setNovoBairroTaxa(e.target.value)}
                placeholder="0,00"
                className="h-10"
              />
            </Field>
            <Button variant="secondary" size="sm" className="h-10" onClick={adicionarBairro} disabled={salvandoNovoBairro}>
              {salvandoNovoBairro ? "Salvando…" : "Adicionar"}
            </Button>
          </div>
        </Card>
        <HistoricoPrecos atualizacao={cardapio} />
      </main>
    </div>
  );
}
