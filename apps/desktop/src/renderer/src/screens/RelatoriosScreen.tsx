import { useEffect, useState } from "react";
import type {
  CanalVenda,
  CelulaMapaCalor,
  EstatisticaPreparo,
  FechamentoDoDia,
  FormaPagamento,
  HistoricoPreco,
  LancamentoFuncionario,
  ProdutoAbc,
  RankingSabor,
  RelatorioOperador,
  ResumoFinanceiro,
  TipoLancamentoFuncionario,
} from "@castelinho/shared";
import { formatCentavos } from "../lib/shared-runtime";
import { useNavegacaoStore } from "../store/useNavegacaoStore";
import { Badge, Button, Card, EmptyState, Field, PageHeader, Select, TextInput } from "../components/ui";

/** Escapa um campo pro padrão CSV (aspas quando tem vírgula/aspas/quebra de linha). */
function campoCsv(valor: string | number): string {
  const texto = String(valor);
  if (/[",\n]/.test(texto)) return `"${texto.replace(/"/g, '""')}"`;
  return texto;
}

function paraCsv(cabecalhos: string[], linhas: Array<Array<string | number>>): string {
  return [cabecalhos, ...linhas].map((linha) => linha.map(campoCsv).join(",")).join("\r\n");
}

/** Exportação em CSV (seção 5.8) — sempre com diálogo nativo "Salvar como", nunca escolhe o caminho sozinho. */
function BotaoExportarCsv({ nomeArquivo, gerarCsv }: { nomeArquivo: string; gerarCsv: () => string }): JSX.Element {
  const [exportando, setExportando] = useState(false);

  async function exportar(): Promise<void> {
    setExportando(true);
    await window.castelinho.relatorios.exportarCsv(nomeArquivo, gerarCsv());
    setExportando(false);
  }

  return (
    <Button variant="ghost" size="sm" onClick={exportar} disabled={exportando}>
      {exportando ? "…" : "CSV"}
    </Button>
  );
}

const CLASSE_ABC_TONE = { A: "success", B: "warning", C: "neutral" } as const;

const ESTACAO_LABEL: Record<string, string> = { pizza: "Pizza", produto: "Produto" };

const DIA_SEMANA_LABEL = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

/** Sequencial de um hue só (vermelho da marca), claro→escuro conforme a intensidade — nunca arco-íris. */
function corDaCelula(contagem: number, maximo: number): string {
  if (contagem === 0) return "rgb(245 245 245)";
  const intensidade = maximo > 0 ? contagem / maximo : 0;
  const alpha = 0.15 + intensidade * 0.85;
  return `rgb(220 38 38 / ${alpha.toFixed(2)})`;
}

function formatarDataHora(iso: string): string {
  return new Date(iso).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}

function hojeIso(): string {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
}

function inicioMesIso(): string {
  return `${hojeIso().slice(0, 8)}01`;
}

function centavosDoTexto(texto: string): number {
  const valor = Number(texto.trim().replace(/\./g, "").replace(",", "."));
  return Number.isFinite(valor) ? Math.round(valor * 100) : -1;
}

const FORMA_LABEL: Record<FormaPagamento, string> = {
  dinheiro: "Dinheiro",
  debito: "Débito",
  credito: "Crédito",
  pix: "Pix",
  vale_refeicao: "Vale-refeição",
  fiado: "Fiado",
};

const CANAL_LABEL: Record<CanalVenda, string> = {
  salao: "Salão",
  retirada: "Retirada",
  delivery: "Delivery",
};

/**
 * Relatórios e fechamento (seção 5.8) — cada seção busca seus próprios
 * dados de forma independente, então uma seção lenta ou vazia nunca trava
 * as outras.
 */
export default function RelatoriosScreen(): JSX.Element {
  const fecharRelatorios = useNavegacaoStore((s) => s.fecharRelatorios);

  const [historicoPrecos, setHistoricoPrecos] = useState<HistoricoPreco[] | null>(null);
  const [dataFechamento, setDataFechamento] = useState(hojeIso());
  const [fechamento, setFechamento] = useState<FechamentoDoDia | null>(null);
  const [rankingSabores, setRankingSabores] = useState<RankingSabor[] | null>(null);
  const [curvaAbc, setCurvaAbc] = useState<ProdutoAbc[] | null>(null);
  const [mapaCalor, setMapaCalor] = useState<CelulaMapaCalor[] | null>(null);
  const maximoMovimento = mapaCalor ? Math.max(...mapaCalor.map((c) => c.contagem)) : 0;
  const [tempoPreparo, setTempoPreparo] = useState<EstatisticaPreparo[] | null>(null);
  const [porOperador, setPorOperador] = useState<RelatorioOperador[] | null>(null);
  const [exportandoPdf, setExportandoPdf] = useState(false);
  const [imprimindoCupom, setImprimindoCupom] = useState(false);
  const [mensagemCupom, setMensagemCupom] = useState<string | null>(null);
  const [dataInicioFinanceiro, setDataInicioFinanceiro] = useState(inicioMesIso());
  const [dataFimFinanceiro, setDataFimFinanceiro] = useState(hojeIso());
  const [resumoFinanceiro, setResumoFinanceiro] = useState<ResumoFinanceiro | null>(null);
  const [lancamentosFuncionarios, setLancamentosFuncionarios] = useState<LancamentoFuncionario[] | null>(null);
  const [funcionarioNome, setFuncionarioNome] = useState("");
  const [tipoFuncionario, setTipoFuncionario] = useState<TipoLancamentoFuncionario>("pagamento");
  const [valorFuncionario, setValorFuncionario] = useState("");
  const [dataFuncionario, setDataFuncionario] = useState(hojeIso());
  const [descricaoFuncionario, setDescricaoFuncionario] = useState("");
  const [mensagemFinanceira, setMensagemFinanceira] = useState<string | null>(null);

  useEffect(() => {
    window.castelinho.relatorios.historicoPrecos().then(setHistoricoPrecos);
    window.castelinho.relatorios.rankingSabores().then(setRankingSabores);
    window.castelinho.relatorios.curvaAbcProdutos().then(setCurvaAbc);
    window.castelinho.relatorios.mapaDeCalor().then(setMapaCalor);
    window.castelinho.relatorios.tempoPreparo().then(setTempoPreparo);
    window.castelinho.relatorios.cancelamentosEDescontos().then(setPorOperador);
  }, []);

  useEffect(() => {
    setFechamento(null);
    window.castelinho.relatorios.fechamentoDoDia(dataFechamento).then(setFechamento);
  }, [dataFechamento]);

  function carregarFinanceiro(): void {
    setResumoFinanceiro(null);
    setLancamentosFuncionarios(null);
    Promise.all([
      window.castelinho.relatorios.resumoFinanceiro(dataInicioFinanceiro, dataFimFinanceiro),
      window.castelinho.relatorios.listarLancamentosFuncionarios(dataInicioFinanceiro, dataFimFinanceiro),
    ]).then(([resumo, lancamentos]) => {
      setResumoFinanceiro(resumo);
      setLancamentosFuncionarios(lancamentos);
    });
  }

  useEffect(() => {
    carregarFinanceiro();
  }, [dataInicioFinanceiro, dataFimFinanceiro]);

  async function salvarLancamentoFuncionario(): Promise<void> {
    const valorCentavos = centavosDoTexto(valorFuncionario);
    if (!funcionarioNome.trim() || valorCentavos <= 0) {
      setMensagemFinanceira("Informe funcionário e valor maior que zero.");
      return;
    }
    const resultado = await window.castelinho.relatorios.registrarLancamentoFuncionario({
      funcionarioNome,
      tipo: tipoFuncionario,
      valorCentavos,
      dataCompetencia: dataFuncionario,
      descricao: descricaoFuncionario,
    });
    if (!resultado.ok) {
      setMensagemFinanceira(resultado.mensagem);
      return;
    }
    setFuncionarioNome("");
    setValorFuncionario("");
    setDescricaoFuncionario("");
    setMensagemFinanceira("Lançamento registrado.");
    carregarFinanceiro();
  }

  async function removerLancamentoFuncionario(id: number): Promise<void> {
    if (!window.confirm("Excluir este lançamento de funcionário?")) return;
    const resultado = await window.castelinho.relatorios.excluirLancamentoFuncionario(id);
    setMensagemFinanceira(resultado.ok ? "Lançamento excluído." : resultado.mensagem);
    if (resultado.ok) carregarFinanceiro();
  }

  async function exportarPdf(): Promise<void> {
    setExportandoPdf(true);
    await window.castelinho.relatorios.exportarPdf(`relatorios-${hojeIso()}.pdf`);
    setExportandoPdf(false);
  }

  async function imprimirCupomFechamento(): Promise<void> {
    setImprimindoCupom(true);
    setMensagemCupom(null);
    const resultado = await window.castelinho.relatorios.imprimirFechamentoDoDia(dataFechamento);
    setMensagemCupom(resultado.ok ? "Cupom enviado pra impressão." : resultado.mensagem);
    setImprimindoCupom(false);
  }

  return (
    <div className="flex h-full flex-col bg-neutral-50">
      <PageHeader
        title="Relatórios"
        onVoltar={fecharRelatorios}
        right={
          <Button variant="ghost-dark" onClick={exportarPdf} disabled={exportandoPdf}>
            {exportandoPdf ? "Exportando…" : "Exportar PDF"}
          </Button>
        }
      />

      <main className="flex-1 overflow-y-auto p-6">
        <Card className="mb-8">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-base font-bold tracking-tight text-neutral-800">Resultado geral</h2>
              <p className="text-xs text-neutral-500">
                Vendas menos custo do estoque vendido e pagamentos líquidos dos funcionários.
              </p>
            </div>
            <div className="flex gap-2">
              <Field label="De"><TextInput type="date" value={dataInicioFinanceiro} onChange={(e) => setDataInicioFinanceiro(e.target.value)} className="h-10 w-40" /></Field>
              <Field label="Até"><TextInput type="date" value={dataFimFinanceiro} onChange={(e) => setDataFimFinanceiro(e.target.value)} className="h-10 w-40" /></Field>
            </div>
          </div>

          {resumoFinanceiro === null ? (
            <p className="text-sm text-neutral-500">Carregando…</p>
          ) : (
            <>
              <div className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl bg-neutral-50 p-3"><p className="text-xs text-neutral-500">Vendas</p><p className="text-lg font-bold text-neutral-800">{formatCentavos(resumoFinanceiro.vendasCentavos)}</p></div>
                <div className="rounded-xl bg-neutral-50 p-3"><p className="text-xs text-neutral-500">Custo das vendas</p><p className="text-lg font-bold text-red-700">{formatCentavos(resumoFinanceiro.custoMercadoriasVendidasCentavos)}</p></div>
                <div className="rounded-xl bg-neutral-50 p-3"><p className="text-xs text-neutral-500">Funcionários (líquido)</p><p className="text-lg font-bold text-red-700">{formatCentavos(resumoFinanceiro.custoFuncionariosLiquidoCentavos)}</p></div>
                <div className="rounded-xl bg-red-50 p-3"><p className="text-xs text-red-600">Lucro líquido estimado</p><p className="text-lg font-bold text-red-800">{formatCentavos(resumoFinanceiro.lucroLiquidoCentavos)}</p></div>
                <div className="rounded-xl bg-neutral-50 p-3"><p className="text-xs text-neutral-500">Lucro bruto</p><p className="text-lg font-bold text-neutral-800">{formatCentavos(resumoFinanceiro.lucroBrutoCentavos)}</p></div>
                <div className="rounded-xl bg-neutral-50 p-3"><p className="text-xs text-neutral-500">Custos totais</p><p className="text-lg font-bold text-neutral-800">{formatCentavos(resumoFinanceiro.custosTotaisCentavos)}</p></div>
                <div className="rounded-xl bg-neutral-50 p-3"><p className="text-xs text-neutral-500">Margem líquida</p><p className="text-lg font-bold text-neutral-800">{resumoFinanceiro.margemLiquidaPercentual}%</p></div>
                <div className="rounded-xl bg-neutral-50 p-3"><p className="text-xs text-neutral-500">Lucro médio/comanda</p><p className="text-lg font-bold text-neutral-800">{formatCentavos(resumoFinanceiro.lucroMedioPorComandaCentavos)}</p></div>
              </div>
              <p className="text-xs text-neutral-400">
                Pagamentos: {formatCentavos(resumoFinanceiro.pagamentosFuncionariosCentavos)} • descontos: {formatCentavos(resumoFinanceiro.descontosFuncionariosCentavos)} • margem bruta: {resumoFinanceiro.margemBrutaPercentual}%
              </p>
            </>
          )}
        </Card>

        <Card className="mb-8">
          <h2 className="mb-1 text-base font-bold tracking-tight text-neutral-800">Pagamentos e descontos de funcionários</h2>
          <p className="mb-4 text-xs text-neutral-500">
            Pagamento aumenta a despesa; desconto reduz o saldo líquido pago ao funcionário.
          </p>
          <div className="mb-4 flex flex-wrap items-end gap-2 rounded-xl bg-neutral-50 p-3">
            <Field label="Funcionário" className="w-48"><TextInput value={funcionarioNome} onChange={(e) => setFuncionarioNome(e.target.value)} placeholder="Nome" /></Field>
            <Field label="Tipo" className="w-36"><Select value={tipoFuncionario} onChange={(e) => setTipoFuncionario(e.target.value as TipoLancamentoFuncionario)}><option value="pagamento">Pagamento</option><option value="desconto">Desconto</option></Select></Field>
            <Field label="Valor (R$)" className="w-32"><TextInput value={valorFuncionario} onChange={(e) => setValorFuncionario(e.target.value)} placeholder="0,00" /></Field>
            <Field label="Data" className="w-40"><TextInput type="date" value={dataFuncionario} onChange={(e) => setDataFuncionario(e.target.value)} /></Field>
            <Field label="Descrição" className="w-52"><TextInput value={descricaoFuncionario} onChange={(e) => setDescricaoFuncionario(e.target.value)} placeholder="Salário, adiantamento…" /></Field>
            <Button size="sm" onClick={salvarLancamentoFuncionario}>Registrar</Button>
          </div>
          {mensagemFinanceira && <p className="mb-3 text-xs text-neutral-500">{mensagemFinanceira}</p>}
          {lancamentosFuncionarios === null ? (
            <p className="text-sm text-neutral-500">Carregando…</p>
          ) : lancamentosFuncionarios.length === 0 ? (
            <EmptyState>Nenhum lançamento de funcionário no período.</EmptyState>
          ) : (
            <div className="overflow-x-auto"><table className="w-full min-w-[680px] border-collapse text-sm">
              <thead><tr className="border-b border-neutral-200 text-left text-neutral-500"><th className="py-2 pr-3">Data</th><th className="px-2 py-2">Funcionário</th><th className="px-2 py-2">Tipo</th><th className="px-2 py-2">Descrição</th><th className="px-2 py-2 text-right">Valor</th><th className="pl-2 py-2" /></tr></thead>
              <tbody>{lancamentosFuncionarios.map((lancamento) => (
                <tr key={lancamento.id} className="border-b border-neutral-100">
                  <td className="py-2 pr-3 text-neutral-500">{new Date(`${lancamento.dataCompetencia}T12:00:00`).toLocaleDateString("pt-BR")}</td>
                  <td className="px-2 py-2 font-medium text-neutral-800">{lancamento.funcionarioNome}</td>
                  <td className="px-2 py-2"><Badge tone={lancamento.tipo === "pagamento" ? "warning" : "success"}>{lancamento.tipo === "pagamento" ? "Pagamento" : "Desconto"}</Badge></td>
                  <td className="px-2 py-2 text-neutral-500">{lancamento.descricao ?? "—"}</td>
                  <td className="px-2 py-2 text-right font-semibold">{formatCentavos(lancamento.valorCentavos)}</td>
                  <td className="pl-2 py-2 text-right"><Button variant="ghost" size="sm" onClick={() => removerLancamentoFuncionario(lancamento.id)}>Excluir</Button></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </Card>

        <Card className="mb-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold tracking-tight text-neutral-800">Fechamento do dia</h2>
              <p className="text-xs text-neutral-500">Soma os pagamentos do dia, não é por sessão de caixa.</p>
            </div>
            <div className="flex items-center gap-2">
              <TextInput
                type="date"
                value={dataFechamento}
                onChange={(e) => setDataFechamento(e.target.value)}
                className="h-10 w-40"
              />
              {fechamento && fechamento.numeroComandas > 0 && (
                <>
                  <BotaoExportarCsv
                    nomeArquivo={`fechamento-${dataFechamento}.csv`}
                    gerarCsv={() =>
                      paraCsv(
                        ["Tipo", "Categoria", "Total"],
                        [
                          ...fechamento.totalPorForma.map((l) => [
                            "Forma de pagamento",
                            FORMA_LABEL[l.forma as FormaPagamento] ?? l.forma,
                            formatCentavos(l.totalCentavos),
                          ]),
                          ...fechamento.totalPorCanal.map((l) => [
                            "Canal",
                            CANAL_LABEL[l.canal],
                            formatCentavos(l.totalCentavos),
                          ]),
                        ],
                      )
                    }
                  />
                  <Button variant="ghost" size="sm" onClick={imprimirCupomFechamento} disabled={imprimindoCupom}>
                    {imprimindoCupom ? "…" : "Imprimir cupom"}
                  </Button>
                </>
              )}
            </div>
          </div>

          {mensagemCupom && <p className="mb-3 text-xs text-neutral-500">{mensagemCupom}</p>}

          {fechamento === null ? (
            <p className="text-sm text-neutral-500">Carregando…</p>
          ) : fechamento.numeroComandas === 0 ? (
            <EmptyState>Nenhuma venda registrada nesse dia.</EmptyState>
          ) : (
            <div>
              <div className="mb-5 grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl bg-neutral-50 p-3">
                  <p className="text-xs text-neutral-500">Total vendido</p>
                  <p className="text-lg font-bold text-neutral-800">
                    {formatCentavos(fechamento.totalVendidoCentavos)}
                  </p>
                </div>
                <div className="rounded-xl bg-neutral-50 p-3">
                  <p className="text-xs text-neutral-500">Comandas</p>
                  <p className="text-lg font-bold text-neutral-800">{fechamento.numeroComandas}</p>
                </div>
                <div className="rounded-xl bg-neutral-50 p-3">
                  <p className="text-xs text-neutral-500">Ticket médio</p>
                  <p className="text-lg font-bold text-neutral-800">
                    {formatCentavos(fechamento.ticketMedioCentavos)}
                  </p>
                </div>
              </div>

              <div className="grid gap-6 sm:grid-cols-2">
                <div>
                  <p className="mb-2 text-sm font-semibold text-neutral-600">Por forma de pagamento</p>
                  <ul className="divide-y divide-neutral-100">
                    {fechamento.totalPorForma.map((linha) => (
                      <li key={linha.forma} className="flex items-center justify-between py-1.5 text-sm">
                        <span className="text-neutral-700">{FORMA_LABEL[linha.forma as FormaPagamento] ?? linha.forma}</span>
                        <span className="font-semibold text-neutral-800">{formatCentavos(linha.totalCentavos)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="mb-2 text-sm font-semibold text-neutral-600">Por canal</p>
                  <ul className="divide-y divide-neutral-100">
                    {fechamento.totalPorCanal.map((linha) => (
                      <li key={linha.canal} className="flex items-center justify-between py-1.5 text-sm">
                        <span className="text-neutral-700">
                          {CANAL_LABEL[linha.canal]} <span className="text-neutral-400">({linha.numeroComandas})</span>
                        </span>
                        <span className="font-semibold text-neutral-800">{formatCentavos(linha.totalCentavos)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}
        </Card>

        <div className="mb-8 grid gap-6 lg:grid-cols-2">
          <Card>
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-base font-bold tracking-tight text-neutral-800">Ranking de sabores</h2>
              {rankingSabores && rankingSabores.length > 0 && (
                <BotaoExportarCsv
                  nomeArquivo="ranking-sabores.csv"
                  gerarCsv={() =>
                    paraCsv(
                      ["Sabor", "Quantidade", "Receita"],
                      rankingSabores.map((l) => [l.nome, l.quantidade, formatCentavos(l.receitaCentavos)]),
                    )
                  }
                />
              )}
            </div>
            <p className="mb-4 text-xs text-neutral-500">Mais pedidos primeiro, contando meio a meio pros dois sabores.</p>

            {rankingSabores === null ? (
              <p className="text-sm text-neutral-500">Carregando…</p>
            ) : rankingSabores.length === 0 ? (
              <EmptyState>Nenhuma pizza vendida ainda.</EmptyState>
            ) : (
              <ol className="divide-y divide-neutral-100">
                {rankingSabores.map((linha, indice) => (
                  <li key={linha.nome} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <span className="text-neutral-700">
                      <span className="mr-2 text-neutral-400">{indice + 1}º</span>
                      {linha.nome}
                    </span>
                    <span className="shrink-0 text-neutral-500">{linha.quantidade}x</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          <Card>
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-base font-bold tracking-tight text-neutral-800">Curva ABC de produtos</h2>
              {curvaAbc && curvaAbc.length > 0 && (
                <BotaoExportarCsv
                  nomeArquivo="curva-abc-produtos.csv"
                  gerarCsv={() =>
                    paraCsv(
                      ["Produto", "Classe", "Quantidade", "Receita", "% receita", "% acumulado"],
                      curvaAbc.map((l) => [
                        l.nome,
                        l.classe,
                        l.quantidade,
                        formatCentavos(l.receitaCentavos),
                        l.percentualReceita,
                        l.percentualAcumulado,
                      ]),
                    )
                  }
                />
              )}
            </div>
            <p className="mb-4 text-xs text-neutral-500">
              A concentra até 80% da receita, B até 95%, C o resto — só bebida/sobremesa/catálogo, não pizza.
            </p>

            {curvaAbc === null ? (
              <p className="text-sm text-neutral-500">Carregando…</p>
            ) : curvaAbc.length === 0 ? (
              <EmptyState>Nenhum produto de catálogo vendido ainda.</EmptyState>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {curvaAbc.map((linha) => (
                  <li key={linha.nome} className="flex items-center justify-between gap-3 py-2 text-sm">
                    <div className="flex min-w-0 items-center gap-2">
                      <Badge tone={CLASSE_ABC_TONE[linha.classe]}>{linha.classe}</Badge>
                      <span className="truncate text-neutral-700">{linha.nome}</span>
                    </div>
                    <span className="shrink-0 font-semibold text-neutral-800">
                      {formatCentavos(linha.receitaCentavos)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <Card className="mb-8">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold tracking-tight text-neutral-800">Mapa de calor de movimento</h2>
              <p className="text-xs text-neutral-500">Quantas comandas abriram em cada dia da semana × horário.</p>
            </div>
            {mapaCalor && (
              <div className="flex items-center gap-1.5 text-xs text-neutral-400">
                <span>Menos</span>
                <span className="h-3 w-16 rounded-full" style={{ background: "linear-gradient(to right, rgb(245 245 245), rgb(220 38 38))" }} />
                <span>Mais</span>
              </div>
            )}
          </div>

          {mapaCalor === null ? (
            <p className="text-sm text-neutral-500">Carregando…</p>
          ) : mapaCalor.every((celula) => celula.contagem === 0) ? (
            <EmptyState>Nenhuma comanda aberta ainda.</EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <div className="min-w-[720px]">
                <div className="flex">
                  <div className="w-10 shrink-0" />
                  {Array.from({ length: 24 }, (_, hora) => (
                    <div key={hora} className="flex-1 pb-1 text-center text-[10px] text-neutral-400">
                      {hora % 3 === 0 ? hora : ""}
                    </div>
                  ))}
                </div>
                {DIA_SEMANA_LABEL.map((label, diaSemana) => (
                  <div key={diaSemana} className="flex items-center">
                    <div className="w-10 shrink-0 text-xs text-neutral-500">{label}</div>
                    {Array.from({ length: 24 }, (_, hora) => {
                      const contagem = mapaCalor.find((c) => c.diaSemana === diaSemana && c.hora === hora)?.contagem ?? 0;
                      return (
                        <div
                          key={hora}
                          title={`${label} ${hora}h — ${contagem} comanda${contagem === 1 ? "" : "s"}`}
                          className="m-[1px] aspect-square flex-1 rounded"
                          style={{ backgroundColor: corDaCelula(contagem, maximoMovimento) }}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}
        </Card>

        <Card className="mb-8">
          <h2 className="mb-1 text-base font-bold tracking-tight text-neutral-800">Tempo de preparo e SLA</h2>
          <p className="mb-4 text-xs text-neutral-500">
            "Estação" aqui é o tipo do item (pizza/produto) — a TV da cozinha ainda é fila única, sem separar
            por estação de verdade.
          </p>

          {tempoPreparo === null ? (
            <p className="text-sm text-neutral-500">Carregando…</p>
          ) : tempoPreparo.length === 0 ? (
            <EmptyState>Nenhum item marcado como pronto ainda.</EmptyState>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {tempoPreparo.map((linha) => (
                <div key={linha.estacao} className="rounded-xl bg-neutral-50 p-3">
                  <p className="text-sm font-semibold text-neutral-800">
                    {ESTACAO_LABEL[linha.estacao] ?? linha.estacao}
                  </p>
                  <p className="text-xs text-neutral-500">{linha.quantidade} itens prontos</p>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-lg font-bold text-neutral-800">{linha.mediaMinutos} min</span>
                    <Badge tone={linha.dentroDoSlaPercentual >= 90 ? "success" : "warning"}>
                      {linha.dentroDoSlaPercentual}% no SLA
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="mb-8">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-base font-bold tracking-tight text-neutral-800">Cancelamentos e descontos por operador</h2>
            {porOperador && porOperador.length > 0 && (
              <BotaoExportarCsv
                nomeArquivo="cancelamentos-descontos-por-operador.csv"
                gerarCsv={() =>
                  paraCsv(
                    ["Operador", "Cancelamentos", "Valor cancelado", "Descontos", "Valor descontado"],
                    porOperador.map((l) => [
                      l.usuarioNome,
                      l.cancelamentos,
                      formatCentavos(l.valorCanceladoCentavos),
                      l.descontos,
                      formatCentavos(l.valorDescontoCentavos),
                    ]),
                  )
                }
              />
            )}
          </div>
          <p className="mb-4 text-xs text-neutral-500">
            Relatório factual pra conferência — desvio de padrão fica no painel de alertas, não aqui.
          </p>

          {porOperador === null ? (
            <p className="text-sm text-neutral-500">Carregando…</p>
          ) : porOperador.length === 0 ? (
            <EmptyState>Nenhum cancelamento ou desconto registrado ainda.</EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-left text-neutral-500">
                    <th className="py-2 pr-3">Operador</th>
                    <th className="px-2 py-2 text-right">Cancelamentos</th>
                    <th className="px-2 py-2 text-right">Valor cancelado</th>
                    <th className="px-2 py-2 text-right">Descontos</th>
                    <th className="px-2 py-2 text-right">Valor descontado</th>
                  </tr>
                </thead>
                <tbody>
                  {porOperador.map((linha) => (
                    <tr key={linha.usuarioId} className="border-b border-neutral-100">
                      <td className="py-2 pr-3 font-medium text-neutral-800">{linha.usuarioNome}</td>
                      <td className="px-2 py-2 text-right text-neutral-700">{linha.cancelamentos}</td>
                      <td className="px-2 py-2 text-right text-neutral-500">
                        {formatCentavos(linha.valorCanceladoCentavos)}
                      </td>
                      <td className="px-2 py-2 text-right text-neutral-700">{linha.descontos}</td>
                      <td className="px-2 py-2 text-right text-neutral-500">
                        {formatCentavos(linha.valorDescontoCentavos)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card className="mb-8">
          <div className="mb-1 flex items-center justify-between">
            <h2 className="text-base font-bold tracking-tight text-neutral-800">Histórico de preços</h2>
            {historicoPrecos && historicoPrecos.length > 0 && (
              <BotaoExportarCsv
                nomeArquivo="historico-precos.csv"
                gerarCsv={() =>
                  paraCsv(
                    ["Quando", "Item", "Quem", "De", "Para"],
                    historicoPrecos.map((l) => [
                      formatarDataHora(l.dataIso),
                      l.itemDescricao,
                      l.usuarioNome,
                      l.precoAnteriorCentavos != null ? formatCentavos(l.precoAnteriorCentavos) : "—",
                      formatCentavos(l.precoNovoCentavos),
                    ]),
                  )
                }
              />
            )}
          </div>
          <p className="mb-4 text-xs text-neutral-500">Últimas alterações de preço no cardápio, mais recente primeiro.</p>

          {historicoPrecos === null ? (
            <p className="text-sm text-neutral-500">Carregando…</p>
          ) : historicoPrecos.length === 0 ? (
            <EmptyState>Nenhuma alteração de preço registrada ainda.</EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-neutral-200 text-left text-neutral-500">
                    <th className="py-2 pr-3">Quando</th>
                    <th className="px-2 py-2">Item</th>
                    <th className="px-2 py-2">Quem</th>
                    <th className="px-2 py-2 text-right">De</th>
                    <th className="px-2 py-2 text-right">Para</th>
                  </tr>
                </thead>
                <tbody>
                  {historicoPrecos.map((linha, indice) => (
                    <tr key={indice} className="border-b border-neutral-100">
                      <td className="py-2 pr-3 text-neutral-500">{formatarDataHora(linha.dataIso)}</td>
                      <td className="px-2 py-2 font-medium text-neutral-800">{linha.itemDescricao}</td>
                      <td className="px-2 py-2 text-neutral-600">{linha.usuarioNome}</td>
                      <td className="px-2 py-2 text-right text-neutral-500">
                        {linha.precoAnteriorCentavos != null ? formatCentavos(linha.precoAnteriorCentavos) : "—"}
                      </td>
                      <td className="px-2 py-2 text-right font-semibold text-neutral-800">
                        {formatCentavos(linha.precoNovoCentavos)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </main>
    </div>
  );
}
