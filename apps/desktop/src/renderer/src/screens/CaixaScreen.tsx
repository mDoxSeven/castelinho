import RelatorioDiarioPainel from "../components/RelatorioDiarioPainel";
import { useEffect, useState } from "react";
import type { FormaPagamento, TipoMovimentoCaixa } from "@castelinho/shared";
import { formatCentavos, reaisParaCentavos } from "../lib/shared-runtime";
import { useCaixaStore } from "../store/useCaixaStore";
import { useNavegacaoStore } from "../store/useNavegacaoStore";
import { Banner, Button, Card, PageHeader, TextInput } from "../components/ui";

const FORMAS: Record<FormaPagamento, string> = {
  dinheiro: "Dinheiro", credito: "Cartão de crédito", debito: "Cartão de débito",
  pix: "Pix", online: "Pagamento online", fiado: "Contas a receber (fiado)", vale_refeicao: "Vale-refeição (histórico)",
};

const MOVIMENTO_LABEL: Record<TipoMovimentoCaixa, string> = {
  sangria: "Sangria (retirada)",
  suprimento: "Suprimento (reforço)",
};

export default function CaixaScreen(): JSX.Element {
  const fecharTelaCaixa = useNavegacaoStore((s) => s.fecharTelaCaixa);
  const sessao = useCaixaStore((s) => s.sessao);
  const movimentos = useCaixaStore((s) => s.movimentos);
  const carregando = useCaixaStore((s) => s.carregando);
  const erro = useCaixaStore((s) => s.erro);
  const carregar = useCaixaStore((s) => s.carregar);
  const abrir = useCaixaStore((s) => s.abrir);
  const registrarMovimento = useCaixaStore((s) => s.registrarMovimento);
  const fechar = useCaixaStore((s) => s.fechar);
  const limparErro = useCaixaStore((s) => s.limparErro);

  const [valorAbertura, setValorAbertura] = useState("");
  const [abrindo, setAbrindo] = useState(false);

  const [movimentoTipoAtivo, setMovimentoTipoAtivo] = useState<TipoMovimentoCaixa | null>(null);
  const [movimentoValor, setMovimentoValor] = useState("");
  const [movimentoMotivo, setMovimentoMotivo] = useState("");
  const [registrando, setRegistrando] = useState(false);

  const [etapaFechamento, setEtapaFechamento] = useState<0 | 1 | 2>(0);
  const [valorContado, setValorContado] = useState("");
  const [totalConfirmado, setTotalConfirmado] = useState(0);
  const [totalPorForma, setTotalPorForma] = useState<{forma: FormaPagamento; totalCentavos: number}[]>([]);
  const [valorEsperado, setValorEsperado] = useState<number | null>(null);
  const [conferindo, setConferindo] = useState(false);
  const [fechando, setFechando] = useState(false);
  const [fechamentoConcluido, setFechamentoConcluido] = useState(false);

  useEffect(() => {
    carregar();
  }, [carregar]);

  async function handleAbrir(): Promise<void> {
    let valorCentavos: number;
    try {
      valorCentavos = reaisParaCentavos(valorAbertura || "0");
    } catch {
      return;
    }
    setAbrindo(true);
    const ok = await abrir(valorCentavos);
    setAbrindo(false);
    if (ok) setValorAbertura("");
  }

  function abrirFormularioMovimento(tipo: TipoMovimentoCaixa): void {
    limparErro();
    setMovimentoTipoAtivo(tipo);
    setMovimentoValor("");
    setMovimentoMotivo("");
  }

  async function handleRegistrarMovimento(): Promise<void> {
    if (!movimentoTipoAtivo) return;
    let valorCentavos: number;
    try {
      valorCentavos = reaisParaCentavos(movimentoValor || "0");
    } catch {
      return;
    }
    setRegistrando(true);
    const ok = await registrarMovimento({
      tipo: movimentoTipoAtivo,
      valorCentavos,
      motivo: movimentoMotivo,
    });
    setRegistrando(false);
    if (ok) setMovimentoTipoAtivo(null);
  }

  function iniciarFechamento(): void {
    limparErro();
    setValorContado("");
    setValorEsperado(null);
    setEtapaFechamento(1);
  }

  async function conferir(): Promise<void> {
    let valorCentavos: number;
    try {
      valorCentavos = reaisParaCentavos(valorContado || "0");
    } catch {
      return;
    }
    setConferindo(true);
    try {
      const resultado = await window.castelinho.caixa.conferencia();
      if (!resultado.ok) { useCaixaStore.setState({erro: resultado.mensagem}); return; }
      setValorEsperado(resultado.dado.valorEsperadoCentavos);
      setTotalConfirmado(resultado.dado.totalConfirmadoCentavos);
      setTotalPorForma(resultado.dado.totalPorForma);
    } catch {
      useCaixaStore.setState({erro: "Falha ao consultar o fechamento. Tente novamente."});
      return;
    } finally { setConferindo(false); }
    setValorContado((valorCentavos / 100).toFixed(2));
    setEtapaFechamento(2);
  }

  async function confirmarFechamento(): Promise<void> {
    let valorCentavos: number;
    try {
      valorCentavos = reaisParaCentavos(valorContado || "0");
    } catch {
      return;
    }
    setFechando(true);
    const fechada = await fechar(valorCentavos);
    setFechando(false);
    if (fechada) {
      setEtapaFechamento(0);
      setFechamentoConcluido(true);
    }
  }



  return (
    <div className="flex h-full flex-col bg-neutral-50">
      <PageHeader title="Gerenciar caixa" onVoltar={fecharTelaCaixa} />

      <main className="flex-1 overflow-y-auto p-6">
        <RelatorioDiarioPainel atualizacao={movimentos} />
        {erro && (
          <Banner tone="error" className="mb-4">
            {erro}{" "}
            <button type="button" onClick={limparErro} className="ml-2 underline">
              fechar
            </button>
          </Banner>
        )}

        {fechamentoConcluido && (
          <Banner tone="success" className="mb-4">
            Caixa fechado com sucesso.{" "}
            <button type="button" onClick={() => setFechamentoConcluido(false)} className="ml-2 underline">
              fechar aviso
            </button>
          </Banner>
        )}

        {carregando && !sessao ? (
          <p className="text-neutral-500">Carregando…</p>
        ) : !sessao ? (
          <Card className="mx-auto max-w-md">
            <h2 className="mb-1 text-base font-bold tracking-tight text-neutral-800">Abrir caixa</h2>
            <p className="mb-4 text-sm text-neutral-500">
              Informe o valor inicial (fundo de troco) que está na gaveta.
            </p>
            <div className="mb-4 flex items-center gap-2">
              <span className="text-sm text-neutral-500">R$</span>
              <TextInput
                inputMode="decimal"
                value={valorAbertura}
                onChange={(e) => setValorAbertura(e.target.value)}
                placeholder="0,00"
                className="flex-1"
              />
            </div>
            <Button variant="secondary" className="w-full" onClick={handleAbrir} disabled={abrindo}>
              {abrindo ? "Abrindo…" : "Abrir caixa"}
            </Button>
          </Card>
        ) : (
          <div className="mx-auto max-w-2xl space-y-6">
            <Card>
              <p className="text-sm text-neutral-500">Caixa aberto desde</p>
              <p className="text-lg font-semibold text-neutral-800">
                {new Date(sessao.abertaEm).toLocaleString("pt-BR")}
              </p>
              <p className="mt-2 text-sm text-neutral-500">
                Fundo de troco inicial: {formatCentavos(sessao.valorAberturaCentavos)}
              </p>
            </Card>

            <Card>
              <h2 className="mb-3 text-base font-bold tracking-tight text-neutral-800">Registrar entrada ou retirada de dinheiro</h2>
              <div className="mb-4 flex gap-3">
                <Button variant="neutral" className="flex-1" onClick={() => abrirFormularioMovimento("sangria")}>
                  Retirar dinheiro
                </Button>
                <Button variant="neutral" className="flex-1" onClick={() => abrirFormularioMovimento("suprimento")}>
                  Adicionar dinheiro
                </Button>
              </div>

              {movimentoTipoAtivo && (
                <div className="mb-4 space-y-2 rounded-xl bg-neutral-50 p-3">
                  <p className="text-sm font-semibold text-neutral-700">
                    {MOVIMENTO_LABEL[movimentoTipoAtivo]}
                  </p>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-neutral-500">R$</span>
                    <TextInput
                      inputMode="decimal"
                      value={movimentoValor}
                      onChange={(e) => setMovimentoValor(e.target.value)}
                      placeholder="0,00"
                      className="h-10 flex-1"
                    />
                  </div>
                  <TextInput
                    value={movimentoMotivo}
                    onChange={(e) => setMovimentoMotivo(e.target.value)}
                    placeholder="Motivo (obrigatório)"
                    className="h-10"
                  />
                  <div className="flex gap-2">
                    <Button variant="ghost" className="flex-1" onClick={() => setMovimentoTipoAtivo(null)}>
                      Cancelar
                    </Button>
                    <Button
                      variant="secondary"
                      className="flex-1"
                      onClick={handleRegistrarMovimento}
                      disabled={registrando || movimentoMotivo.trim().length === 0}
                    >
                      {registrando ? "Salvando…" : "Confirmar"}
                    </Button>
                  </div>
                </div>
              )}

              {movimentos.length === 0 ? (
                <p className="text-sm text-neutral-500">Nenhuma sangria ou suprimento nesta sessão.</p>
              ) : (
                <ul className="divide-y divide-neutral-100">
                  {movimentos.map((movimento) => (
                    <li key={movimento.id} className="flex items-center justify-between py-2 text-sm">
                      <div>
                        <p className="font-medium text-neutral-800">{MOVIMENTO_LABEL[movimento.tipo]}</p>
                        <p className="text-xs text-neutral-500">
                          {movimento.motivo} · {new Date(movimento.createdAt).toLocaleTimeString("pt-BR")}
                        </p>
                      </div>
                      <span
                        className={`font-semibold ${movimento.tipo === "sangria" ? "text-red-600" : "text-emerald-600"}`}
                      >
                        {movimento.tipo === "sangria" ? "-" : "+"}
                        {formatCentavos(movimento.valorCentavos)}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <details><summary className="cursor-pointer text-base font-bold tracking-tight text-neutral-800">Conferir dinheiro e encerrar caixa (opcional)</summary>
              <p className="my-3 text-sm text-stone-600">Use quando quiser conferir a gaveta e encerrar esta sessão. O relatório diário pode ser consultado acima a qualquer momento.</p>

              {etapaFechamento === 0 && (
                <Button className="w-full" onClick={iniciarFechamento}>
                  Fechar caixa
                </Button>
              )}

              {etapaFechamento === 1 && (
                <div className="space-y-3">
                  <p className="text-sm text-neutral-600">
                    Conte o dinheiro na gaveta e informe o valor total antes de ver o esperado pelo sistema.
                  </p>
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-neutral-500">R$</span>
                    <TextInput
                      inputMode="decimal"
                      value={valorContado}
                      onChange={(e) => setValorContado(e.target.value)}
                      placeholder="0,00"
                      className="flex-1"
                    />
                  </div>
                  <div className="flex gap-2">
                    <Button variant="ghost" className="flex-1" onClick={() => setEtapaFechamento(0)}>
                      Cancelar
                    </Button>
                    <Button variant="secondary" className="flex-1" onClick={conferir} disabled={conferindo}>
                      {conferindo ? "Conferindo…" : "Conferir"}
                    </Button>
                  </div>
                </div>
              )}

              {etapaFechamento === 2 && valorEsperado != null && (
                <div className="space-y-3">
                  <div className="rounded-xl bg-neutral-50 p-3 text-sm">
                    <h3 className="mb-2 font-bold">Pagamentos confirmados nesta sessão</h3>
                    {totalPorForma.map((linha) => (
                      <div key={linha.forma} className="flex justify-between gap-3 py-1">
                        <span>{FORMAS[linha.forma]}</span>
                        <strong>{formatCentavos(linha.totalCentavos)}</strong>
                      </div>
                    ))}
                    {totalPorForma.length === 0 && <p>Nenhum pagamento registrado nesta sessão.</p>}
                    <p className="my-2 text-xs text-neutral-500">O total soma todas as formas acima, incluindo fiado a receber. Dinheiro na gaveta é conferido abaixo.</p>

                    <div className="flex justify-between py-1">
                      <span className="text-neutral-500">Contado na gaveta</span>
                      <span className="font-semibold">{formatCentavos(reaisParaCentavos(valorContado))}</span>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-neutral-500">Esperado na gaveta (dinheiro)</span>
                      <span className="font-semibold">{formatCentavos(valorEsperado)}</span>
                    </div>
                    <div className="flex justify-between border-t border-neutral-200 py-1 pt-2 font-bold text-emerald-700">
                      <span>Total confirmado</span>
                      <span>{formatCentavos(totalConfirmado)}</span>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="ghost" className="flex-1" onClick={() => setEtapaFechamento(0)}>
                      Cancelar
                    </Button>
                    <Button className="flex-1" onClick={confirmarFechamento} disabled={fechando}>
                      {fechando ? "Fechando…" : "Confirmar fechamento"}
                    </Button>
                  </div>
                </div>
              )}
            </details>
            </Card>
          </div>
        )}
      </main>
    </div>
  );
}
