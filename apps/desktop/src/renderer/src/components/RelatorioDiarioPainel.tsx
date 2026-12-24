import ItensVendidosRelatorio from "./ItensVendidosRelatorio";
import { useEffect, useState } from "react";
import { LuFileDown, LuMail, LuPrinter, LuRefreshCw } from "react-icons/lu";
import type { RelatorioDiario } from "@castelinho/shared";
import { formatCentavos } from "../lib/shared-runtime";
import { hojeIso } from "../lib/datas";
import { useSessionStore } from "../store/useSessionStore";
import { useNavegacaoStore } from "../store/useNavegacaoStore";
import { Banner, Button, Card, Field, TextInput } from "./ui";

const FORMAS: Record<string, string> = {
  dinheiro: "Dinheiro",
  pix: "Pix",
  credito: "Crédito",
  debito: "Débito",
  online: "Pagamento online",
  vale_refeicao: "Vale-refeição",
  fiado: "Fiado",
};
const CANAIS: Record<string, string> = {
  salao: "Salão e balcão",
  retirada: "Retirada",
  delivery: "Delivery",
};

export default function RelatorioDiarioPainel({
  atualizacao,
}: {
  atualizacao: unknown;
}): JSX.Element {
  const [data, setData] = useState(hojeIso);
  const [relatorio, setRelatorio] = useState<RelatorioDiario | null>(null);
  const [destinatario, setDestinatario] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [acao, setAcao] = useState<string | null>(null);
  const [revisao, setRevisao] = useState(0);
  const usuario = useSessionStore((s) => s.usuario);
  const abrirConfiguracoes = useNavegacaoStore((s) => s.abrirConfiguracoes);

  useEffect(() => {
    let ativo = true;
    setRelatorio(null);
    setErro("");
    setAviso("");
    if (!data) return;
    window.castelinho.relatorios
      .diario(data)
      .then((resultado) => {
        if (!ativo) return;
        if (resultado.ok) setRelatorio(resultado.dado);
        else setErro(resultado.mensagem);
      })
      .catch(() => {
        if (ativo) setErro("Não foi possível carregar o relatório diário.");
      });
    return () => {
      ativo = false;
    };
  }, [data, revisao, atualizacao]);

  useEffect(() => {
    let ativo = true;
    window.castelinho.relatorios
      .emailDestino()
      .then((email) => {
        if (ativo) setDestinatario(email);
      })
      .catch(() => {
        if (ativo) setDestinatario("");
      });
    return () => {
      ativo = false;
    };
  }, []);

  async function executar(tipo: "pdf" | "email" | "imprimir"): Promise<void> {
    setAcao(tipo);
    setErro("");
    setAviso("");
    try {
      if (tipo === "pdf") {
        const resultado =
          await window.castelinho.relatorios.salvarDiarioPdf(data);
        if (!resultado.ok) setErro(resultado.mensagem);
        else if (resultado.dado) setAviso("PDF salvo.");
      } else if (tipo === "email") {
        const resultado =
          await window.castelinho.relatorios.enviarDiarioEmail(data);
        if (!resultado.ok) setErro(resultado.mensagem);
        else setAviso("Relatório enviado para " + resultado.dado + ".");
      } else {
        const resultado =
          await window.castelinho.relatorios.imprimirFechamentoDoDia(data);
        if (!resultado.ok) setErro(resultado.mensagem);
        else
          setAviso(
            resultado.dado.impresso
              ? "Relatório enviado à impressora."
              : "Relatório salvo na fila de impressão. Confira a conexão da impressora.",
          );
      }
    } catch {
      setErro("Não foi possível concluir a ação. Tente novamente.");
    } finally {
      setAcao(null);
    }
  }

  return (
    <Card id="relatorio-diario" className="mb-6">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">Relatório diário</h2>
          <p className="mt-1 text-sm text-stone-600">
            Totais automáticos por dia. Consulte mesmo com o caixa aberto.
          </p>
        </div>
        <div className="flex items-end gap-2">
          <Field label="Dia do relatório">
            <TextInput
              type="date"
              value={data}
              disabled={acao !== null}
              onChange={(e) => setData(e.target.value)}
            />
          </Field>
          <Button
            variant="neutral"
            disabled={acao !== null}
            onClick={() => setRevisao((valor) => valor + 1)}
          >
            <LuRefreshCw aria-hidden className="h-4 w-4" /> Atualizar
          </Button>
        </div>
      </div>
      {erro && (
        <Banner tone="error" className="mb-3">
          {erro}
        </Banner>
      )}
      {aviso && (
        <div role="status">
          <Banner tone="success" className="mb-3">
            {aviso}
          </Banner>
        </div>
      )}
      {relatorio && (
        <>
          <div className="mb-5 grid gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-emerald-50 p-3">
              <p className="text-xs text-stone-600">Total vendido</p>
              <p className="text-xl font-bold">
                {formatCentavos(relatorio.vendas.totalVendidoCentavos)}
              </p>
            </div>
            <div className="rounded-xl bg-stone-50 p-3">
              <p className="text-xs text-stone-600">Pedidos pagos</p>
              <p className="text-xl font-bold">
                {relatorio.vendas.numeroComandas}
              </p>
            </div>
            <div className="rounded-xl bg-stone-50 p-3">
              <p className="text-xs text-stone-600">Valor médio por pedido</p>
              <p className="text-xl font-bold">
                {formatCentavos(relatorio.vendas.ticketMedioCentavos)}
              </p>
            </div>
            <div className="rounded-xl bg-stone-50 p-3">
              <p className="text-xs text-stone-600">Pedidos abertos do dia</p>
              <p className="text-xl font-bold">{relatorio.pedidosAbertos}</p>
            </div>
          </div>
          <ItensVendidosRelatorio itens={relatorio.itensVendidos}/>
          <div className="mb-5 grid gap-5 sm:grid-cols-2">
            <div>
              <h3 className="mb-2 text-sm font-bold">Por forma de pagamento</h3>
              {relatorio.vendas.totalPorForma.length === 0 && (
                <p className="text-sm text-stone-500">
                  Sem pagamentos neste dia.
                </p>
              )}
              {relatorio.vendas.totalPorForma.map((item) => (
                <div
                  key={item.forma}
                  className="flex justify-between border-b border-stone-100 py-2 text-sm"
                >
                  <span>{FORMAS[item.forma] ?? item.forma}</span>
                  <strong>{formatCentavos(item.totalCentavos)}</strong>
                </div>
              ))}
            </div>
            <div>
              <h3 className="mb-2 text-sm font-bold">Por canal</h3>
              {relatorio.vendas.totalPorCanal.map((item) => (
                <div
                  key={item.canal}
                  className="flex justify-between border-b border-stone-100 py-2 text-sm"
                >
                  <span>{CANAIS[item.canal]}</span>
                  <strong>{formatCentavos(item.totalCentavos)}</strong>
                </div>
              ))}
            </div>
          </div>
          <div className="mb-4 grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <p>Total confirmado{" "}
                <strong>{formatCentavos(relatorio.vendas.totalVendidoCentavos)}</strong>
              </p>
              <p>
              Suprimentos{" "}
              <strong>{formatCentavos(relatorio.suprimentosCentavos)}</strong>
            </p>
            <p>
              Retiradas de dinheiro{" "}
              <strong>{formatCentavos(relatorio.sangriasCentavos)}</strong>
            </p>
            <p>
              Custo do estoque vendido{" "}
              <strong>
                {formatCentavos(
                  relatorio.financeiro.custoMercadoriasVendidasCentavos,
                )}
              </strong>
            </p>
            <p>
              Taxa do app (10%) <strong>{formatCentavos(-relatorio.financeiro.taxaOnlineCentavos)}</strong>
            </p>
            <p>
              Resultado após custos e taxa{" "}
              <strong>
                {formatCentavos(relatorio.financeiro.lucroLiquidoCentavos)}
              </strong>
            </p>
          </div>
          <div className="flex flex-wrap gap-2 border-t border-stone-200 pt-4">
            <Button
              variant="secondary"
              disabled={acao !== null}
              onClick={() => executar("pdf")}
            >
              <LuFileDown aria-hidden className="h-4 w-4" />{" "}
              {acao === "pdf" ? "Salvando…" : "Salvar PDF"}
            </Button>
            <Button
              variant="neutral"
              disabled={acao !== null || !destinatario}
              onClick={() => executar("email")}
            >
              <LuMail aria-hidden className="h-4 w-4" />{" "}
              {acao === "email" ? "Enviando…" : "Enviar por e-mail"}
            </Button>
            <Button
              variant="neutral"
              disabled={acao !== null}
              onClick={() => executar("imprimir")}
            >
              <LuPrinter aria-hidden className="h-4 w-4" />{" "}
              {acao === "imprimir" ? "Imprimindo…" : "Imprimir relatório"}
            </Button>
          </div>
          <p className="mt-3 text-xs text-stone-600">
            {destinatario
              ? "Enviar para " + destinatario
              : "Cadastre o destinatário e a conta de envio em Configurar PDV."}
          </p>
          {usuario?.perfil !== "caixa" && (
            <button
              type="button"
              className="mt-2 text-sm font-semibold text-castelinho-vermelho"
              onClick={abrirConfiguracoes}
            >
              Configurar e-mail dos relatórios
            </button>
          )}
        </>
      )}
      {!relatorio && !erro && (
        <p className="text-sm text-stone-600">
          {data ? "Carregando relatório…" : "Escolha uma data."}
        </p>
      )}
    </Card>
  );
}
