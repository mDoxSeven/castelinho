import AtalhosDaTela from "../components/AtalhosDaTela";
import { useEffect, useState } from "react";
import type {
  Cardapio,
  CategoriaInsumo,
  EntidadeFichaTecnica,
  MovimentoEstoqueRelatorio,
  NivelEstoque,
  RelatorioBebidaEstoque,
  StatusInsumo,
  UnidadeInsumo,
} from "@castelinho/shared";
import { UNIDADES_INSUMO } from "@castelinho/shared/dist/types";
import { useNavegacaoStore } from "../store/useNavegacaoStore";
import { Badge, Button, Card, EmptyState, Field, PageHeader, Select, TextInput } from "../components/ui";
import { formatCentavos } from "../lib/shared-runtime";

const NIVEL_TONE: Record<NivelEstoque, "success" | "warning" | "danger"> = {
  ok: "success",
  baixo: "warning",
  critico: "danger",
};

const NIVEL_LABEL: Record<NivelEstoque, string> = {
  ok: "Ok",
  baixo: "Baixo",
  critico: "Prestes a acabar",
};

interface OpcaoEntidade {
  id: number;
  nome: string;
}

function centavosDoTexto(texto: string): number {
  const normalizado = texto.trim().replace(/\./g, "").replace(",", ".");
  const valor = Number(normalizado);
  return Number.isFinite(valor) ? Math.round(valor * 100) : -1;
}

function formatarDataHora(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

/** Ajuste manual de estoque (compra ou correção de perda/quebra) — seção 5.7. */
function FormularioAjuste({ insumo, onSalvo }: { insumo: StatusInsumo; onSalvo: () => void }): JSX.Element {
  const [aberto, setAberto] = useState(false);
  const [tipo, setTipo] = useState<"compra" | "ajuste">("compra");
  const [quantidade, setQuantidade] = useState("");
  const [observacao, setObservacao] = useState("");
  const [custoTotal, setCustoTotal] = useState("");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar(): Promise<void> {
    const valor = Number(quantidade.replace(",", "."));
    if (!Number.isFinite(valor) || valor === 0) {
      setErro("Informe uma quantidade válida.");
      return;
    }
    setSalvando(true);
    setErro(null);
    const custoTotalCentavos = tipo === "compra" && custoTotal.trim() !== "" ? centavosDoTexto(custoTotal) : undefined;
    if (custoTotalCentavos != null && custoTotalCentavos < 0) {
      setErro("Informe um custo total válido.");
      setSalvando(false);
      return;
    }
    const resultado = await window.castelinho.estoque.ajustar({
      insumoId: insumo.id,
      tipo,
      quantidade: valor,
      observacao,
      custoTotalCentavos,
    });
    setSalvando(false);
    if (!resultado.ok) {
      setErro(resultado.mensagem);
      return;
    }
    setAberto(false);
    setQuantidade("");
    setObservacao("");
    setCustoTotal("");
    onSalvo();
  }

  if (!aberto) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setAberto(true)}>
        Ajustar
      </Button>
    );
  }

  return (
    <div className="mt-2 flex flex-wrap items-end gap-2 rounded-xl bg-neutral-50 p-3">
      <Field label="Tipo" className="w-32">
        <Select value={tipo} onChange={(e) => setTipo(e.target.value as "compra" | "ajuste")}>
          <option value="compra">Compra (entrada)</option>
          <option value="ajuste">Ajuste (+ / -)</option>
        </Select>
      </Field>
      <Field label={`Quantidade (${insumo.unidade})`} className="w-32">
        <TextInput value={quantidade} onChange={(e) => setQuantidade(e.target.value)} placeholder={tipo === "ajuste" ? "-5" : "10"} />
      </Field>
      <Field label="Observação" className="w-48">
        <TextInput value={observacao} onChange={(e) => setObservacao(e.target.value)} placeholder="opcional" />
      </Field>
      {tipo === "compra" && (
        <Field label="Custo total (R$)" className="w-36">
          <TextInput value={custoTotal} onChange={(e) => setCustoTotal(e.target.value)} placeholder="0,00" />
        </Field>
      )}
      <Button size="sm" onClick={salvar} disabled={salvando}>
        {salvando ? "…" : "Confirmar"}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setAberto(false)}>
        Cancelar
      </Button>
      {erro && <p className="w-full text-xs text-red-600">{erro}</p>}
    </div>
  );
}

function NovoInsumoForm({ onCriado }: { onCriado: () => void }): JSX.Element {
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState("");
  const [unidade, setUnidade] = useState<UnidadeInsumo>("g");
  const [estoqueMinimo, setEstoqueMinimo] = useState("");
  const [estoqueInicial, setEstoqueInicial] = useState("");
  const [custoInicial, setCustoInicial] = useState("");
  const [categoria, setCategoria] = useState<CategoriaInsumo>("ingrediente");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function salvar(): Promise<void> {
    setSalvando(true);
    setErro(null);
    const resultado = await window.castelinho.estoque.criarInsumo({
      nome,
      unidade,
      estoqueMinimo: Number(estoqueMinimo.replace(",", ".")) || 0,
      estoqueInicial: estoqueInicial.trim() === "" ? undefined : Number(estoqueInicial.replace(",", ".")),
      categoria,
      custoInicialCentavos: custoInicial.trim() === "" ? undefined : centavosDoTexto(custoInicial),
    });
    setSalvando(false);
    if (!resultado.ok) {
      setErro(resultado.mensagem);
      return;
    }
    setNome("");
    setEstoqueMinimo("");
    setEstoqueInicial("");
    setCustoInicial("");
    setAberto(false);
    onCriado();
  }

  if (!aberto) {
    return (
      <Button variant="ghost" size="sm" onClick={() => setAberto(true)}>
        + Novo insumo
      </Button>
    );
  }

  return (
    <div className="mt-3 flex flex-wrap items-end gap-2 rounded-xl bg-neutral-50 p-3">
      <Field label="Nome" className="w-48">
        <TextInput value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Queijo mussarela" />
      </Field>
      <Field label="Unidade" className="w-28">
        <Select value={unidade} onChange={(e) => setUnidade(e.target.value as UnidadeInsumo)}>
          {UNIDADES_INSUMO.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Categoria" className="w-36">
        <Select value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaInsumo)}>
          <option value="ingrediente">Ingrediente</option>
          <option value="bebida">Bebida</option>
          <option value="outro">Outro</option>
        </Select>
      </Field>
      <Field label="Estoque mínimo" className="w-32">
        <TextInput value={estoqueMinimo} onChange={(e) => setEstoqueMinimo(e.target.value)} placeholder="0" />
      </Field>
      <Field label="Estoque inicial" className="w-32">
        <TextInput value={estoqueInicial} onChange={(e) => setEstoqueInicial(e.target.value)} placeholder="0" />
      </Field>
      <Field label="Custo inicial (R$)" className="w-36">
        <TextInput value={custoInicial} onChange={(e) => setCustoInicial(e.target.value)} placeholder="0,00" />
      </Field>
      <Button size="sm" onClick={salvar} disabled={salvando || nome.trim().length === 0}>
        {salvando ? "…" : "Criar"}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setAberto(false)}>
        Cancelar
      </Button>
      {erro && <p className="w-full text-xs text-red-600">{erro}</p>}
    </div>
  );
}

/** Editor da ficha técnica (seção 5.7) — escolhe uma entidade vendável e diz quanto de cada insumo ela consome por venda. */
function FichaTecnicaEditor({ insumos, cardapio }: { insumos: StatusInsumo[]; cardapio: Cardapio | null }): JSX.Element {
  const [entidadeTipo, setEntidadeTipo] = useState<EntidadeFichaTecnica>("sabor");
  const [entidadeId, setEntidadeId] = useState<number | null>(null);
  const [itens, setItens] = useState<Array<{ insumoId: number; quantidade: string }>>([]);
  const [novoInsumoId, setNovoInsumoId] = useState<number | "">("");
  const [novaQuantidade, setNovaQuantidade] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [mensagem, setMensagem] = useState<string | null>(null);

  const opcoes: OpcaoEntidade[] = !cardapio
    ? []
    : entidadeTipo === "sabor"
      ? cardapio.categorias.flatMap((c) => c.sabores).map((s) => ({ id: s.id, nome: s.nome }))
      : entidadeTipo === "produto"
        ? cardapio.categorias.flatMap((c) => c.produtos).map((p) => ({ id: p.id, nome: p.nome }))
        : entidadeTipo === "borda"
          ? cardapio.bordas.map((b) => ({ id: b.id, nome: b.nome }))
          : cardapio.adicionais.map((a) => ({ id: a.id, nome: a.nome }));

  useEffect(() => {
    setEntidadeId(null);
    setItens([]);
  }, [entidadeTipo]);

  useEffect(() => {
    if (entidadeId == null) {
      setItens([]);
      return;
    }
    setCarregando(true);
    setMensagem(null);
    window.castelinho.estoque.buscarFichaTecnica(entidadeTipo, entidadeId).then((ficha) => {
      setItens(ficha.map((f) => ({ insumoId: f.insumoId, quantidade: String(f.quantidade) })));
      setCarregando(false);
    });
  }, [entidadeTipo, entidadeId]);

  function adicionarLinha(): void {
    if (novoInsumoId === "" || novaQuantidade.trim() === "") return;
    if (itens.some((i) => i.insumoId === novoInsumoId)) return;
    setItens([...itens, { insumoId: novoInsumoId, quantidade: novaQuantidade }]);
    setNovoInsumoId("");
    setNovaQuantidade("");
  }

  function removerLinha(insumoId: number): void {
    setItens(itens.filter((i) => i.insumoId !== insumoId));
  }

  async function salvar(): Promise<void> {
    if (entidadeId == null) return;
    setSalvando(true);
    setMensagem(null);
    const resultado = await window.castelinho.estoque.salvarFichaTecnica({
      entidadeTipo,
      entidadeId,
      itens: itens.map((i) => ({ insumoId: i.insumoId, quantidade: Number(i.quantidade.replace(",", ".")) })),
    });
    setSalvando(false);
    setMensagem(resultado.ok ? "Ficha técnica salva." : resultado.mensagem);
  }

  function nomeDoInsumo(insumoId: number): string {
    return insumos.find((i) => i.id === insumoId)?.nome ?? `#${insumoId}`;
  }

  function unidadeDoInsumo(insumoId: number): string {
    return insumos.find((i) => i.id === insumoId)?.unidade ?? "";
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end gap-2">
        <Field label="Tipo" className="w-40">
          <Select value={entidadeTipo} onChange={(e) => setEntidadeTipo(e.target.value as EntidadeFichaTecnica)}>
            <option value="sabor">Sabor</option>
            <option value="produto">Produto</option>
            <option value="borda">Borda</option>
            <option value="adicional">Adicional</option>
          </Select>
        </Field>
        <Field label="Item" className="w-64">
          <Select
            value={entidadeId ?? ""}
            onChange={(e) => setEntidadeId(e.target.value === "" ? null : Number(e.target.value))}
          >
            <option value="">Selecione…</option>
            {opcoes.map((o) => (
              <option key={o.id} value={o.id}>
                {o.nome}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      {entidadeId == null ? (
        <EmptyState>Escolha um item pra ver ou editar a ficha técnica dele.</EmptyState>
      ) : carregando ? (
        <p className="text-sm text-neutral-500">Carregando…</p>
      ) : insumos.length === 0 ? (
        <EmptyState>Cadastre um insumo antes de montar a ficha técnica.</EmptyState>
      ) : (
        <div>
          {itens.length === 0 ? (
            <EmptyState>Nenhum insumo associado ainda.</EmptyState>
          ) : (
            <ul className="mb-3 divide-y divide-neutral-100">
              {itens.map((item) => (
                <li key={item.insumoId} className="flex items-center justify-between gap-2 py-1.5 text-sm">
                  <span className="text-neutral-700">{nomeDoInsumo(item.insumoId)}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-neutral-500">
                      {item.quantidade} {unidadeDoInsumo(item.insumoId)}
                    </span>
                    <button
                      type="button"
                      onClick={() => removerLinha(item.insumoId)}
                      className="text-xs font-semibold text-red-600 hover:underline"
                    >
                      Remover
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="mb-3 flex flex-wrap items-end gap-2">
            <Field label="Insumo" className="w-48">
              <Select value={novoInsumoId} onChange={(e) => setNovoInsumoId(e.target.value === "" ? "" : Number(e.target.value))}>
                <option value="">Selecione…</option>
                {insumos
                  .filter((i) => !itens.some((item) => item.insumoId === i.id))
                  .map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.nome} ({i.unidade})
                    </option>
                  ))}
              </Select>
            </Field>
            <Field label="Quantidade" className="w-28">
              <TextInput value={novaQuantidade} onChange={(e) => setNovaQuantidade(e.target.value)} placeholder="0" />
            </Field>
            <Button variant="ghost" size="sm" onClick={adicionarLinha}>
              + Adicionar
            </Button>
          </div>

          <Button size="sm" onClick={salvar} disabled={salvando}>
            {salvando ? "Salvando…" : "Salvar ficha técnica"}
          </Button>
          {mensagem && <p className="mt-2 text-xs text-neutral-500">{mensagem}</p>}
        </div>
      )}
    </div>
  );
}

function ListaEstoque({ itens, onSalvo }: { itens: StatusInsumo[]; onSalvo: () => void }): JSX.Element {
  if (itens.length === 0) return <EmptyState>Nenhum item nessa categoria.</EmptyState>;
  return (
    <ul className="divide-y divide-neutral-100">
      {itens.map((insumo) => (
        <li key={insumo.id} className="py-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span className="truncate font-medium text-neutral-800">{insumo.nome}</span>
              <Badge tone={NIVEL_TONE[insumo.nivel]}>{NIVEL_LABEL[insumo.nivel]}</Badge>
              {insumo.produtoId != null && <Badge tone="neutral">Vinculado ao cardápio</Badge>}
            </div>
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-sm text-neutral-600">
                  {insumo.estoqueAtual} {insumo.unidade}
                  <span className="text-neutral-400"> / mín. {insumo.estoqueMinimo}</span>
                </p>
                <p className="text-[11px] text-neutral-400">
                  Custo médio: {formatCentavos(Math.round(insumo.custoMedioMillicentavos / 1000))}/{insumo.unidade}
                </p>
              </div>
              <FormularioAjuste insumo={insumo} onSalvo={onSalvo} />
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}

const TIPO_MOVIMENTO_LABEL: Record<MovimentoEstoqueRelatorio["tipo"], string> = {
  compra: "Entrada",
  venda: "Venda",
  estorno: "Estorno",
  ajuste: "Ajuste",
};

/**
 * Estoque e ficha técnica (seção 5.7): cadastro de insumos, ajuste manual
 * (compra/perda), ficha técnica por item vendável e o nível de alerta — a
 * baixa automática por venda já roda no lançamento do item, sem tela.
 */
export default function EstoqueScreen(): JSX.Element {
  const fecharEstoque = useNavegacaoStore((s) => s.fecharEstoque);
  const [insumos, setInsumos] = useState<StatusInsumo[] | null>(null);
  const [cardapio, setCardapio] = useState<Cardapio | null>(null);
  const [movimentos, setMovimentos] = useState<MovimentoEstoqueRelatorio[] | null>(null);
  const [bebidas, setBebidas] = useState<RelatorioBebidaEstoque[] | null>(null);

  function recarregarInsumos(): void {
    Promise.all([
      window.castelinho.estoque.listarInsumos(),
      window.castelinho.estoque.listarMovimentos({ limite: 300 }),
      window.castelinho.estoque.relatorioBebidas(),
    ]).then(([novosInsumos, novosMovimentos, novasBebidas]) => {
      setInsumos(novosInsumos);
      setMovimentos(novosMovimentos);
      setBebidas(novasBebidas);
    });
  }

  useEffect(() => {
    recarregarInsumos();
    window.castelinho.cardapio.buscar().then(setCardapio);
  }, []);

  return (
    <div className="flex h-full flex-col bg-neutral-50">
      <PageHeader title="Controlar estoque" onVoltar={fecharEstoque} />

      <main className="flex-1 overflow-y-auto p-6">
        <AtalhosDaTela atalhos={[
          { id: "ingredientes", rotulo: "Ver ingredientes" },
          { id: "bebidas", rotulo: "Ver bebidas" },
          { id: "relatorio-bebidas", rotulo: "Ver relatório de bebidas" },
          { id: "movimentacoes", rotulo: "Ver movimentações" },
          { id: "receitas", rotulo: "Definir ingredientes por item" },
        ]} />
        <Card id="ingredientes" tabIndex={-1} className="mb-8">
          <h2 className="mb-1 text-base font-bold tracking-tight text-neutral-800">Ingredientes e outros insumos</h2>
          <p className="mb-4 text-xs text-neutral-500">
            A venda baixa o estoque sozinha pela ficha técnica; aqui é só compra e ajuste manual.
          </p>

          {insumos === null ? (
            <p className="text-sm text-neutral-500">Carregando…</p>
          ) : <ListaEstoque itens={insumos.filter((i) => i.categoria !== "bebida")} onSalvo={recarregarInsumos} />}

          <NovoInsumoForm onCriado={recarregarInsumos} />
        </Card>

        <Card id="bebidas" tabIndex={-1} className="mb-8">
          <h2 className="mb-1 text-base font-bold tracking-tight text-neutral-800">Bebidas</h2>
          <p className="mb-4 text-xs text-neutral-500">
            Toda bebida do cardápio aparece aqui automaticamente. Cada unidade vendida gera uma baixa de uma unidade.
          </p>
          {insumos === null ? (
            <p className="text-sm text-neutral-500">Carregando…</p>
          ) : (
            <ListaEstoque itens={insumos.filter((i) => i.categoria === "bebida")} onSalvo={recarregarInsumos} />
          )}
        </Card>

        <Card id="relatorio-bebidas" tabIndex={-1} className="mb-8">
          <h2 className="mb-1 text-base font-bold tracking-tight text-neutral-800">Relatório de bebidas</h2>
          <p className="mb-4 text-xs text-neutral-500">Entradas, saídas, custo e última reposição, separado dos ingredientes.</p>
          {bebidas === null ? (
            <p className="text-sm text-neutral-500">Carregando…</p>
          ) : bebidas.length === 0 ? (
            <EmptyState>Nenhuma bebida vinculada ao cardápio.</EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-sm">
                <thead><tr className="border-b border-neutral-200 text-left text-neutral-500">
                  <th className="py-2 pr-3">Bebida</th><th className="px-2 py-2 text-right">Atual</th>
                  <th className="px-2 py-2 text-right">Entradas</th><th className="px-2 py-2 text-right">Saídas</th>
                  <th className="px-2 py-2 text-right">Custo médio</th><th className="px-2 py-2 text-right">Valor em estoque</th>
                  <th className="pl-2 py-2">Última entrada</th>
                </tr></thead>
                <tbody>{bebidas.map((bebida) => (
                  <tr key={bebida.insumoId} className="border-b border-neutral-100">
                    <td className="py-2 pr-3 font-medium text-neutral-800">{bebida.nome}</td>
                    <td className="px-2 py-2 text-right">{bebida.estoqueAtual}</td>
                    <td className="px-2 py-2 text-right text-green-700">+{bebida.entradas}</td>
                    <td className="px-2 py-2 text-right text-red-700">-{bebida.saidas}</td>
                    <td className="px-2 py-2 text-right">{formatCentavos(bebida.custoMedioUnitarioCentavos)}</td>
                    <td className="px-2 py-2 text-right font-semibold">{formatCentavos(bebida.valorEmEstoqueCentavos)}</td>
                    <td className="pl-2 py-2 text-neutral-500">{bebida.ultimaEntradaIso ? formatarDataHora(bebida.ultimaEntradaIso) : "—"}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </Card>

        <Card id="movimentacoes" tabIndex={-1} className="mb-8">
          <h2 className="mb-1 text-base font-bold tracking-tight text-neutral-800">Histórico de movimentações</h2>
          <p className="mb-4 text-xs text-neutral-500">Registro datado de entradas, vendas, estornos e ajustes.</p>
          {movimentos === null ? (
            <p className="text-sm text-neutral-500">Carregando…</p>
          ) : movimentos.length === 0 ? (
            <EmptyState>Nenhuma movimentação registrada.</EmptyState>
          ) : (
            <div className="max-h-96 overflow-auto">
              <table className="w-full min-w-[760px] border-collapse text-sm">
                <thead><tr className="sticky top-0 border-b border-neutral-200 bg-white text-left text-neutral-500">
                  <th className="py-2 pr-3">Data</th><th className="px-2 py-2">Item</th><th className="px-2 py-2">Tipo</th>
                  <th className="px-2 py-2 text-right">Quantidade</th><th className="px-2 py-2 text-right">Saldo</th>
                  <th className="px-2 py-2 text-right">Custo</th><th className="pl-2 py-2">Observação</th>
                </tr></thead>
                <tbody>{movimentos.map((movimento) => (
                  <tr key={movimento.id} className="border-b border-neutral-100">
                    <td className="py-2 pr-3 text-neutral-500">{formatarDataHora(movimento.dataIso)}</td>
                    <td className="px-2 py-2 font-medium text-neutral-800">{movimento.insumoNome}</td>
                    <td className="px-2 py-2">{TIPO_MOVIMENTO_LABEL[movimento.tipo]}</td>
                    <td className="px-2 py-2 text-right">{movimento.quantidade > 0 ? "+" : ""}{movimento.quantidade} {movimento.unidade}</td>
                    <td className="px-2 py-2 text-right">{movimento.saldoApos}</td>
                    <td className="px-2 py-2 text-right">{formatCentavos(movimento.custoTotalCentavos)}</td>
                    <td className="pl-2 py-2 text-neutral-500">{movimento.observacao ?? movimento.usuarioNome ?? "—"}</td>
                  </tr>
                ))}</tbody>
              </table>
            </div>
          )}
        </Card>

        <Card id="receitas" tabIndex={-1}>
          <h2 className="mb-1 text-base font-bold tracking-tight text-neutral-800">Definir ingredientes por item</h2>
          <p className="mb-4 text-xs text-neutral-500">
            Quanto de cada insumo um sabor, produto, borda ou adicional consome por venda.
          </p>

          {insumos === null || cardapio === null ? (
            <p className="text-sm text-neutral-500">Carregando…</p>
          ) : (
            <FichaTecnicaEditor insumos={insumos} cardapio={cardapio} />
          )}
        </Card>
      </main>
    </div>
  );
}
