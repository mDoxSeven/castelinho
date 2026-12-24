import { LuLightbulb, LuX } from "react-icons/lu";
import { useEffect, useMemo, useRef, useState } from "react";
import type {
  DescontoInput,
  FechamentoComandaResultado,
  FormaPagamento,
  PagamentoInput,
  SugestaoUpsell,
} from "@castelinho/shared";
import {
  calcularDivisaoIgual,
  calcularTotalComDescontoETaxa,
  formatCentavos,
  reaisParaCentavos,
} from "../lib/shared-runtime";
import { Banner, Button, TextInput } from "./ui";

interface FecharContaModalProps {
  comandaId: number;
  pedidoDeMesa: boolean;
  totalCentavos: number;
  taxaServicoPercentualSugerida: number;
  onFechar: () => void;
  onFechado: () => void;
}

const FORMAS: Array<{ valor: FormaPagamento; label: string }> = [
  { valor: "dinheiro", label: "Dinheiro" },
  { valor: "debito", label: "Débito" },
  { valor: "credito", label: "Crédito" },
  { valor: "pix", label: "Pix" },
  { valor: "online", label: "Pagamento online" },
  { valor: "fiado", label: "Fiado" },
];

interface LinhaPagamento {
  id: number;
  forma: FormaPagamento;
  valor: string;
  valorRecebido: string;
}

function paraCentavosSeguro(texto: string): number {
  try {
    return reaisParaCentavos(texto || "0");
  } catch {
    return 0;
  }
}

/**
 * Fecha a conta com uma ou mais formas de pagamento (seção 5.6). Mostra um
 * preview do total (desconto → taxa) recalculando localmente com a mesma
 * função pura do main process, pra dar feedback instantâneo sem round-trip —
 * o servidor recalcula tudo de novo antes de gravar, então não há risco de
 * divergência.
 */
export default function FecharContaModal({
  comandaId,
  pedidoDeMesa,
  totalCentavos,
  taxaServicoPercentualSugerida,
  onFechar,
  onFechado,
}: FecharContaModalProps): JSX.Element {
  const [caixaAberto, setCaixaAberto] = useState<boolean | null>(null);
  const [taxaServicoAceita, setTaxaServicoAceita] = useState(false);
  const [descontoAtivo, setDescontoAtivo] = useState(false);
  const [descontoTipo, setDescontoTipo] = useState<DescontoInput["tipo"]>("percentual");
  const [descontoValor, setDescontoValor] = useState("");
  const [descontoMotivo, setDescontoMotivo] = useState("");
  const [divisaoN, setDivisaoN] = useState("2");
  const [divisaoAberta, setDivisaoAberta] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [imprimirComprovante, setImprimirComprovante] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [fechamento, setFechamento] = useState<FechamentoComandaResultado | null>(null);
  const [sugestaoUpsell, setSugestaoUpsell] = useState<SugestaoUpsell | null>(null);

  const proximoId = useRef(1);
  const [pagamentos, setPagamentos] = useState<LinhaPagamento[]>(() => {
    return [{ id: 0, forma: "dinheiro", valor: (totalCentavos / 100).toFixed(2), valorRecebido: "" }];
  });

  useEffect(() => {
    window.castelinho.comandas.buscarComItens(comandaId).then((pedido) => {
      if (pedido?.pagamentoPrevisto) setPagamentos((linhas) => linhas.map((linha, indice) => indice === 0 ? {...linha, forma: pedido.pagamentoPrevisto!} : linha));
    });
    window.castelinho.caixa.buscarAberta().then((sessao) => setCaixaAberto(sessao != null));
  }, []);

  useEffect(() => {
    window.castelinho.comandas.sugerirUpsell(comandaId).then(setSugestaoUpsell);
  }, [comandaId]);

  const desconto: DescontoInput | undefined = useMemo(() => {
    if (!descontoAtivo || descontoMotivo.trim().length === 0) return undefined;
    const valor = descontoTipo === "percentual" ? Number(descontoValor) : paraCentavosSeguro(descontoValor);
    if (!Number.isFinite(valor)) return undefined;
    return { tipo: descontoTipo, valor, motivo: descontoMotivo.trim() };
  }, [descontoAtivo, descontoTipo, descontoValor, descontoMotivo]);

  const totalCalc = useMemo(() => {
    try {
      return calcularTotalComDescontoETaxa(totalCentavos, {
        desconto,
        taxaServicoAceita,
        taxaServicoPercentual: taxaServicoPercentualSugerida,
      });
    } catch {
      return null;
    }
  }, [totalCentavos, desconto, taxaServicoAceita, taxaServicoPercentualSugerida]);

  const totalDevidoCentavos = totalCalc?.totalDevidoCentavos ?? totalCentavos;
  const totalAnterior = useRef(totalDevidoCentavos);
  useEffect(() => {
    const anterior = totalAnterior.current;
    totalAnterior.current = totalDevidoCentavos;
    if (anterior === totalDevidoCentavos) return;
    setPagamentos((linhas) => {
      const unica = linhas[0];
      if (linhas.length !== 1 || !unica || paraCentavosSeguro(unica.valor) !== anterior) return linhas;
      return [{ ...unica, valor: (totalDevidoCentavos / 100).toFixed(2) }];
    });
  }, [totalDevidoCentavos]);
  const somaPagamentosCentavos = pagamentos.reduce((acc, linha) => acc + paraCentavosSeguro(linha.valor), 0);
  const acrescimoCredito = pagamentos.reduce((soma, linha) => soma + (linha.forma === "credito" ? Math.round(paraCentavosSeguro(linha.valor) * 0.05) : 0), 0);
  const restanteCentavos = totalDevidoCentavos - somaPagamentosCentavos;

  const partesDivisao = useMemo(() => {
    const n = Number(divisaoN);
    if (!Number.isInteger(n) || n <= 0) return null;
    try {
      return calcularDivisaoIgual(totalDevidoCentavos, n);
    } catch {
      return null;
    }
  }, [divisaoN, totalDevidoCentavos]);

  function adicionarLinha(): void {
    const id = proximoId.current++;
    setPagamentos((atual) => [
      ...atual,
      {
        id,
        forma: "dinheiro",
        valor: restanteCentavos > 0 ? (restanteCentavos / 100).toFixed(2) : "0,00",
        valorRecebido: "",
      },
    ]);
  }

  function removerLinha(id: number): void {
    setPagamentos((atual) => (atual.length > 1 ? atual.filter((linha) => linha.id !== id) : atual));
  }

  function atualizarLinha(id: number, patch: Partial<LinhaPagamento>): void {
    setPagamentos((atual) => atual.map((linha) => (linha.id === id ? { ...linha, ...patch } : linha)));
  }

  async function confirmarFechamento(): Promise<void> {
    if (enviando || fechamento) return;
    setErro(null);
    const pagamentosInput: PagamentoInput[] = pagamentos.map((linha) => ({
      forma: linha.forma,
      valorCentavos: paraCentavosSeguro(linha.valor),
      valorRecebidoCentavos:
        linha.forma === "dinheiro" && linha.valorRecebido.trim().length > 0
          ? paraCentavosSeguro(linha.valorRecebido)
          : undefined,
    }));

    setEnviando(true);
    try {
      const resultado = await window.castelinho.comandas.fechar({
        comandaId, pagamentos: pagamentosInput, imprimirComprovante, taxaServicoAceita, desconto,
      });
      if (!resultado.ok) { setErro(resultado.mensagem); return; }
      setFechamento(resultado.dado);
    } catch { setErro("Não foi possível confirmar o pagamento. Confira o estado do pedido antes de tentar novamente."); }
    finally { setEnviando(false); }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Receber pagamento"
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/50 p-4 backdrop-blur-[2px]"
    >
      <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-xl">
        <header className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
          <h2 className="text-lg font-bold text-neutral-800">Receber pagamento</h2>
          <button type="button" disabled={enviando} onClick={fechamento ? onFechado : onFechar} aria-label="Fechar" className="text-neutral-400 hover:text-neutral-600">
            <LuX aria-hidden className="h-5 w-5" />
          </button>
        </header>

        <div className="p-5">
          {!fechamento && <p className="mb-3 rounded bg-amber-50 p-3 text-sm">
            Crédito acrescenta 5% sobre a parcela. Informe o valor da parcela antes do acréscimo.
            {acrescimoCredito > 0 && <strong className="block">Acréscimo {formatCentavos(acrescimoCredito)} · Total a cobrar {formatCentavos(totalDevidoCentavos + acrescimoCredito)}</strong>}
          </p>}
          {fechamento ? (
            <div className="space-y-3">
              <Banner tone="success">
                Conta fechada! Total pago: {formatCentavos(fechamento.totalDevidoCentavos)}
              </Banner>
              {fechamento.pagamentos.some((p) => p.trocoCentavos != null && p.trocoCentavos > 0) && (
                <ul className="space-y-1 text-sm text-neutral-700">
                  {fechamento.pagamentos
                    .filter((p) => p.trocoCentavos != null && p.trocoCentavos > 0)
                    .map((p) => (
                      <li key={p.id}>
                        Troco ({p.forma}): <strong>{formatCentavos(p.trocoCentavos ?? 0)}</strong>
                      </li>
                    ))}
                </ul>
              )}
              <p className="text-xs text-neutral-500">{!fechamento.impressao ? "Pagamento registrado sem imprimir comprovante." : fechamento.impressao.impresso ? "Comprovante enviado à impressora do caixa." : `Pagamento registrado. ${fechamento.impressao.mensagem ?? "Confira a fila de impressão."}`}</p>
              <Button variant="secondary" className="w-full" onClick={onFechado}>
                OK
              </Button>
            </div>
          ) : caixaAberto === false ? (
            <div className="space-y-3">
              <Banner tone="warning">
                O caixa ainda não foi aberto hoje. Abra o caixa antes de receber pagamentos.
              </Banner>
              <Button variant="ghost" className="w-full" onClick={onFechar}>
                Entendi
              </Button>
            </div>
          ) : (
            <div className="space-y-5">
              {erro && <Banner tone="error">{erro}</Banner>}
              <label className="flex items-center gap-3 rounded-lg border border-neutral-200 p-3 text-sm font-semibold">
                <input type="checkbox" className="h-5 w-5" checked={imprimirComprovante} onChange={(e) => setImprimirComprovante(e.target.checked)} />
                Imprimir comprovante ao confirmar pagamento
              </label>

              {sugestaoUpsell && (
                <p className="text-sm text-neutral-500">
                  <LuLightbulb aria-hidden className="mr-1 inline-block h-4 w-4 text-amber-600" /> Que tal oferecer <strong className="text-neutral-700">{sugestaoUpsell.descricao}</strong>? Sai
                  junto em {Math.round(sugestaoUpsell.taxa * 100)}% dos pedidos parecidos.
                </p>
              )}

              {pedidoDeMesa && (<div className="flex items-center justify-between rounded-lg bg-neutral-50 px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-neutral-700">Taxa de serviço</p>
                  <p className="text-xs text-neutral-500">{taxaServicoPercentualSugerida}% sugerido</p>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={taxaServicoAceita}
                    onChange={(e) => setTaxaServicoAceita(e.target.checked)}
                    className="h-5 w-5"
                  />
                  Cliente aceitou
                </label>
              </div>)}

              <div className="rounded-lg bg-neutral-50 px-4 py-3">
                <label className="flex items-center gap-2 text-sm font-semibold text-neutral-700">
                  <input
                    type="checkbox"
                    checked={descontoAtivo}
                    onChange={(e) => setDescontoAtivo(e.target.checked)}
                    className="h-5 w-5"
                  />
                  Aplicar desconto
                </label>
                {descontoAtivo && (
                  <div className="mt-3 space-y-2">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setDescontoTipo("percentual")}
                        className={`h-9 flex-1 rounded-lg text-sm font-semibold transition ${
                          descontoTipo === "percentual"
                            ? "bg-castelinho-vermelho text-white"
                            : "bg-white text-neutral-600"
                        }`}
                      >
                        %
                      </button>
                      <button
                        type="button"
                        onClick={() => setDescontoTipo("valor")}
                        className={`h-9 flex-1 rounded-lg text-sm font-semibold transition ${
                          descontoTipo === "valor" ? "bg-castelinho-vermelho text-white" : "bg-white text-neutral-600"
                        }`}
                      >
                        R$
                      </button>
                      <input
                        type="text"
                        inputMode="decimal"
                        value={descontoValor}
                        onChange={(e) => setDescontoValor(e.target.value)}
                        placeholder={descontoTipo === "percentual" ? "10" : "0,00"}
                        className="h-9 w-24 rounded-lg border border-neutral-300 px-2 text-sm"
                      />
                    </div>
                    <input
                      type="text"
                      value={descontoMotivo}
                      onChange={(e) => setDescontoMotivo(e.target.value)}
                      placeholder="Motivo do desconto (obrigatório)"
                      className="h-9 w-full rounded-lg border border-neutral-300 px-3 text-sm"
                    />
                  </div>
                )}
              </div>

              <div className="rounded-lg bg-neutral-50 px-4 py-3 text-sm">
                <div className="flex justify-between py-0.5">
                  <span className="text-neutral-500">Subtotal</span>
                  <span>{formatCentavos(totalCentavos)}</span>
                </div>
                {totalCalc && totalCalc.descontoCentavos > 0 && (
                  <div className="flex justify-between py-0.5">
                    <span className="text-neutral-500">Desconto</span>
                    <span>-{formatCentavos(totalCalc.descontoCentavos)}</span>
                  </div>
                )}
                {totalCalc && totalCalc.taxaServicoCentavos > 0 && (
                  <div className="flex justify-between py-0.5">
                    <span className="text-neutral-500">Taxa de serviço</span>
                    <span>{formatCentavos(totalCalc.taxaServicoCentavos)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-neutral-200 py-1 pt-2 text-base font-bold text-neutral-800">
                  <span>Total a pagar</span>
                  <span>{formatCentavos(totalDevidoCentavos + acrescimoCredito)}</span>
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <p className="text-sm font-semibold text-neutral-700">Pagamento</p>
                  <button type="button" onClick={adicionarLinha} className="text-sm font-semibold text-castelinho-vermelho">
                    + adicionar forma
                  </button>
                </div>
                <div className="space-y-2">
                  {pagamentos.map((linha) => (
                    <div key={linha.id} className="rounded-lg bg-neutral-50 p-2">
                      <div className="flex items-center gap-2">
                        <select
                          aria-label="Forma de pagamento"
                          value={linha.forma}
                          onChange={(e) => atualizarLinha(linha.id, { forma: e.target.value as FormaPagamento })}
                          className="h-10 rounded-lg border border-neutral-300 px-2 text-sm"
                        >
                          {FORMAS.map((forma) => (
                            <option key={forma.valor} value={forma.valor}>
                              {forma.label}
                            </option>
                          ))}
                        </select>
                        <div className="flex flex-1 items-center gap-1">
                          <span className="text-xs text-neutral-500">R$</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={linha.valor}
                            aria-label="Valor do pagamento"
                            onChange={(e) => atualizarLinha(linha.id, { valor: e.target.value })}
                            className="h-10 w-full rounded-lg border border-neutral-300 px-2 text-sm"
                          />
                        </div>
                        {pagamentos.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removerLinha(linha.id)}
                            aria-label="Remover forma de pagamento"
                            className="text-neutral-400 hover:text-red-600"
                          >
                            <LuX aria-hidden className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                      {linha.forma === "dinheiro" && (
                        <div className="mt-2 flex items-center gap-1 pl-1">
                          <span className="text-xs text-neutral-500">Recebeu R$</span>
                          <input
                            type="text"
                            inputMode="decimal"
                            value={linha.valorRecebido}
                            aria-label="Valor recebido em dinheiro"
                            onChange={(e) => atualizarLinha(linha.id, { valorRecebido: e.target.value })}
                            placeholder="(troco automático)"
                            className="h-9 flex-1 rounded-lg border border-neutral-300 px-2 text-sm"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <p
                  className={`mt-2 text-right text-sm font-semibold ${
                    restanteCentavos === 0 ? "text-emerald-600" : "text-amber-600"
                  }`}
                >
                  {restanteCentavos === 0
                    ? "Total conferido"
                    : `Restante: ${formatCentavos(Math.abs(restanteCentavos))}${restanteCentavos < 0 ? " (sobrando)" : ""}`}
                </p>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => setDivisaoAberta((atual) => !atual)}
                  className="text-sm font-semibold text-castelinho-vermelho"
                >
                  {divisaoAberta ? "Ocultar" : "Dividir a conta entre pessoas"}
                </button>
                {divisaoAberta && (
                  <div className="mt-2 rounded-lg bg-neutral-50 p-3">
                    <div className="mb-2 flex items-center gap-2">
                      <span className="text-xs text-neutral-500">Pessoas</span>
                      <input
                        type="number"
                        min={1}
                        value={divisaoN}
                        onChange={(e) => setDivisaoN(e.target.value)}
                        className="h-9 w-20 rounded-lg border border-neutral-300 px-2 text-sm"
                      />
                    </div>
                    {partesDivisao ? (
                      <ul className="text-sm text-neutral-700">
                        {partesDivisao.map((parte, indice) => (
                          <li key={indice}>
                            Pessoa {indice + 1}: {formatCentavos(parte)}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-neutral-500">Informe um número válido de pessoas.</p>
                    )}
                  </div>
                )}
              </div>

              <div className="sticky bottom-0 flex items-center gap-4 border-t border-stone-200 bg-white py-3">
                <div className="shrink-0">
                  <p className="text-xs text-stone-600">Total a pagar</p>
                  <p className="text-lg font-bold tabular-nums">{formatCentavos(totalDevidoCentavos + acrescimoCredito)}</p>
                </div>
                <Button className="h-12 flex-1 text-base" onClick={confirmarFechamento}
                  disabled={enviando || restanteCentavos !== 0}>
                  {enviando ? "Confirmando…" : "Confirmar pagamento"}
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
