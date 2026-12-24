import RelatorioDiarioPainel from "../components/RelatorioDiarioPainel";
import { BotaoExportarCsv, paraCsv } from "../components/ExportarCsv";
import AtalhosDaTela from "../components/AtalhosDaTela";
import { useEffect, useState } from "react";
import type {
  CelulaMapaCalor,
  EstatisticaPreparo,
  ProdutoAbc,
  RankingSabor,
  RelatorioOperador,
  ResumoFinanceiro,
} from "@castelinho/shared";
import { formatCentavos } from "../lib/shared-runtime";
import { useNavegacaoStore } from "../store/useNavegacaoStore";
import { Badge, Button, Card, EmptyState, Field, PageHeader, TextInput } from "../components/ui";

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

function hojeIso(): string {
  const agora = new Date();
  return `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, "0")}-${String(agora.getDate()).padStart(2, "0")}`;
}

function inicioMesIso(): string {
  return `${hojeIso().slice(0, 8)}01`;
}

/**
 * Relatórios e fechamento (seção 5.8) — cada seção busca seus próprios
 * dados de forma independente, então uma seção lenta ou vazia nunca trava
 * as outras.
 */
export default function RelatoriosScreen(): JSX.Element {
  const fecharRelatorios = useNavegacaoStore((s) => s.fecharRelatorios);

  const [rankingSabores, setRankingSabores] = useState<RankingSabor[] | null>(null);
  const [curvaAbc, setCurvaAbc] = useState<ProdutoAbc[] | null>(null);
  const [mapaCalor, setMapaCalor] = useState<CelulaMapaCalor[] | null>(null);
  const maximoMovimento = mapaCalor ? Math.max(...mapaCalor.map((c) => c.contagem)) : 0;
  const [tempoPreparo, setTempoPreparo] = useState<EstatisticaPreparo[] | null>(null);
  const [porOperador, setPorOperador] = useState<RelatorioOperador[] | null>(null);
  const [exportandoPdf, setExportandoPdf] = useState(false);
  const [dataInicioFinanceiro, setDataInicioFinanceiro] = useState(inicioMesIso());
  const [dataFimFinanceiro, setDataFimFinanceiro] = useState(hojeIso());
  const [resumoFinanceiro, setResumoFinanceiro] = useState<ResumoFinanceiro | null>(null);

  useEffect(() => {
    window.castelinho.relatorios.rankingSabores().then(setRankingSabores);
    window.castelinho.relatorios.curvaAbcProdutos().then(setCurvaAbc);
    window.castelinho.relatorios.mapaDeCalor().then(setMapaCalor);
    window.castelinho.relatorios.tempoPreparo().then(setTempoPreparo);
    window.castelinho.relatorios.cancelamentosEDescontos().then(setPorOperador);
  }, []);

  function carregarFinanceiro(): void {
    setResumoFinanceiro(null);
    window.castelinho.relatorios.resumoFinanceiro(dataInicioFinanceiro, dataFimFinanceiro).then((resumo) => {
      setResumoFinanceiro(resumo);
    });
  }

  useEffect(() => {
    carregarFinanceiro();
  }, [dataInicioFinanceiro, dataFimFinanceiro]);

  async function exportarPdf(): Promise<void> {
    setExportandoPdf(true);
    await window.castelinho.relatorios.exportarPdf(`relatorios-${hojeIso()}.pdf`);
    setExportandoPdf(false);
  }

  return (
    <div className="flex h-full flex-col bg-neutral-50">
      <PageHeader
        title="Ver relatórios"
        onVoltar={fecharRelatorios}
        right={
          <Button variant="ghost-dark" onClick={exportarPdf} disabled={exportandoPdf}>
            {exportandoPdf ? "Exportando…" : "Exportar PDF"}
          </Button>
        }
      />

      <main className="flex-1 overflow-y-auto p-6">
        <RelatorioDiarioPainel atualizacao={null}/>
        <AtalhosDaTela atalhos={[
          { id: "vendas-lucro", rotulo: "Ver vendas, custos e lucro" },
          { id: "sabores", rotulo: "Ver sabores mais vendidos" },
          { id: "preparo", rotulo: "Ver tempo de preparo" },
        ]} />
        <Card id="vendas-lucro" tabIndex={-1} className="mb-8">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="text-base font-bold tracking-tight text-neutral-800">Vendas, custos e lucro</h2>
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
                <div className="rounded-xl bg-neutral-50 p-3"><p className="text-xs text-neutral-500">Taxa do app (10%)</p><strong>{formatCentavos(-resumoFinanceiro.taxaOnlineCentavos)}</strong></div>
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





        <div className="mb-8 grid gap-6 lg:grid-cols-2">
          <Card id="sabores" tabIndex={-1}>
            <div className="mb-1 flex items-center justify-between">
              <h2 className="text-base font-bold tracking-tight text-neutral-800">Sabores mais vendidos</h2>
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
              <h2 className="text-base font-bold tracking-tight text-neutral-800">Produtos por participação nas vendas</h2>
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
              <h2 className="text-base font-bold tracking-tight text-neutral-800">Horários de maior movimento</h2>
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

        <Card id="preparo" tabIndex={-1} className="mb-8">
          <h2 className="mb-1 text-base font-bold tracking-tight text-neutral-800">Tempo de preparo e meta</h2>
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
                      {linha.dentroDoSlaPercentual}% dentro da meta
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


      </main>
    </div>
  );
}
