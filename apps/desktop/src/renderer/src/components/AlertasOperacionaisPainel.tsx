import { useEffect, useId, useState } from "react";
import { LuBellRing } from "react-icons/lu";
import type {
  AlertaComandaEsquecida,
  AlertaEstoqueBaixo,
  AlertaImpressaoFalhou,
  AlertaItemProntoParado,
  AnomaliaOperacional,
  ComandaTipo,
} from "@castelinho/shared";
import { useAlertasOperacionaisStore } from "../store/useAlertasOperacionaisStore";
import { useComandaStore } from "../store/useComandaStore";
import { useNavegacaoStore } from "../store/useNavegacaoStore";

const TIPO_LABEL: Record<Exclude<ComandaTipo, "mesa">, string> = {
  balcao: "Balcão",
  retirada: "Retirada",
  delivery: "Delivery",
};

function descreverOrigem(mesaNumero: number | null, tipo: ComandaTipo): string {
  if (mesaNumero != null) return `Mesa ${mesaNumero}`;
  return TIPO_LABEL[tipo as Exclude<ComandaTipo, "mesa">] ?? "Comanda";
}

const TIPO_ANOMALIA_LABEL: Record<AnomaliaOperacional["tipo"], string> = {
  cancelamento: "cancelamentos",
  desconto: "descontos",
  sangria: "sangrias",
};

/**
 * Comanda esquecida / item pronto parado (seção 6, item 7) não é uma
 * urgência do tipo "chamado de garçom" — é um lembrete pra passar o olho
 * quando der, então fica recolhido num badge em vez de estourar por cima da
 * tela igual as notificações de tempo real.
 */
export default function AlertasOperacionaisPainel(): JSX.Element | null {
  const iniciar = useAlertasOperacionaisStore((s) => s.iniciar);
  const alertas = useAlertasOperacionaisStore((s) => s.alertas);
  const carregarComanda = useComandaStore((s) => s.carregar);
  const abrirComandaNaTela = useNavegacaoStore((s) => s.abrirComanda);
  const [aberto, setAberto] = useState(false);
  const painelId = useId();
  const [reimprimindoId, setReimprimindoId] = useState<number | null>(null);

  useEffect(() => {
    iniciar();
  }, [iniciar]);

  const recarregar = useAlertasOperacionaisStore((s) => s.recarregar);
  const total =
    alertas.comandasEsquecidas.length +
    alertas.itensProntosParados.length +
    alertas.impressoesFalhas.length +
    alertas.anomalias.length +
    alertas.estoqueBaixo.length;

  useEffect(() => {
    if (total === 0) setAberto(false);
  }, [total]);

  async function irParaComanda(comandaId: number): Promise<void> {
    await carregarComanda(comandaId);
    abrirComandaNaTela(comandaId);
    setAberto(false);
  }

  async function reimprimir(jobId: number): Promise<void> {
    setReimprimindoId(jobId);
    await window.castelinho.impressao.reimprimir(jobId);
    setReimprimindoId(null);
    recarregar();
  }

  if (total === 0) return null;

  return (
    <div className="pointer-events-none fixed bottom-6 right-6 z-[90] flex flex-col items-end gap-3">
        <section
          id={painelId}
          hidden={!aberto}
          aria-label="Alertas da operação"
          className="pointer-events-auto max-h-[min(24rem,calc(100vh-7rem))] w-80 max-w-[calc(100vw-3rem)] space-y-3 overflow-auto rounded-2xl bg-white p-4 shadow-2xl ring-1 ring-neutral-900/10"
        >
          <h2 className="text-sm font-bold text-stone-900">Alertas da operação</h2>
          {alertas.comandasEsquecidas.length > 0 && (
            <div className="mb-2">
              <p className="mb-1 px-1 text-[11px] font-bold uppercase tracking-wide text-neutral-400">
                Sem lançamento há tempo
              </p>
              <ul className="space-y-1">
                {alertas.comandasEsquecidas.map((alerta: AlertaComandaEsquecida) => (
                  <li key={`comanda-${alerta.comandaId}`}>
                    <button
                      type="button"
                      onClick={() => irParaComanda(alerta.comandaId)}
                      className="flex w-full items-center justify-between rounded-xl bg-amber-50 px-3 py-2 text-left text-sm text-amber-800 transition hover:bg-amber-100"
                    >
                      <span className="font-semibold">{descreverOrigem(alerta.mesaNumero, alerta.tipo)}</span>
                      <span className="text-xs">{alerta.minutosParada} min parada</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {alertas.itensProntosParados.length > 0 && (
            <div>
              <p className="mb-1 px-1 text-[11px] font-bold uppercase tracking-wide text-neutral-400">
                Pronto e não retirado
              </p>
              <ul className="space-y-1">
                {alertas.itensProntosParados.map((alerta: AlertaItemProntoParado) => (
                  <li key={`item-${alerta.itemId}`}>
                    <button
                      type="button"
                      onClick={() => irParaComanda(alerta.comandaId)}
                      className="flex w-full items-center justify-between gap-2 rounded-xl bg-teal-50 px-3 py-2 text-left text-sm text-teal-800 transition hover:bg-teal-100"
                    >
                      <span className="min-w-0 flex-1 truncate">
                        <span className="font-semibold">{descreverOrigem(alerta.mesaNumero, alerta.tipo)}</span>
                        {" · "}
                        {alerta.descricao}
                      </span>
                      <span className="shrink-0 text-xs">{alerta.minutosParado} min</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {alertas.impressoesFalhas.length > 0 && (
            <div>
              <p className="mb-1 px-1 text-[11px] font-bold uppercase tracking-wide text-neutral-400">
                Cozinha não imprimiu
              </p>
              <ul className="space-y-1">
                {alertas.impressoesFalhas.map((alerta: AlertaImpressaoFalhou) => (
                  <li key={`impressao-${alerta.jobId}`}>
                    <div className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-800">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => irParaComanda(alerta.comandaId)}
                          className="min-w-0 flex-1 truncate text-left font-semibold hover:underline"
                        >
                          {descreverOrigem(alerta.mesaNumero, alerta.tipo)}
                        </button>
                        <button
                          type="button"
                          onClick={() => reimprimir(alerta.jobId)}
                          disabled={reimprimindoId != null}
                          className="shrink-0 rounded-lg bg-red-600 px-2 py-1 text-xs font-bold text-white transition hover:bg-red-700 disabled:opacity-50"
                        >
                          {reimprimindoId === alerta.jobId ? "…" : "Reimprimir"}
                        </button>
                      </div>
                      {alerta.ultimoErro && <p className="mt-0.5 truncate text-xs text-red-600">{alerta.ultimoErro}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {alertas.anomalias.length > 0 && (
            <div>
              <p className="mb-1 px-1 text-[11px] font-bold uppercase tracking-wide text-neutral-400">
                Fora do padrão hoje
              </p>
              <ul className="space-y-1">
                {alertas.anomalias.map((anomalia: AnomaliaOperacional, indice) => (
                  <li key={`anomalia-${anomalia.usuarioId}-${anomalia.tipo}-${indice}`}>
                    <div className="rounded-xl bg-purple-50 px-3 py-2 text-sm text-purple-800">
                      <p className="font-semibold">{anomalia.usuarioNome}</p>
                      <p className="text-xs">
                        {anomalia.contagem} {TIPO_ANOMALIA_LABEL[anomalia.tipo]} hoje, contra uma média de{" "}
                        {anomalia.mediaDosOutros} entre os outros operadores
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {alertas.estoqueBaixo.length > 0 && (
            <div>
              <p className="mb-1 px-1 text-[11px] font-bold uppercase tracking-wide text-neutral-400">
                Estoque
              </p>
              <ul className="space-y-1">
                {alertas.estoqueBaixo.map((alerta: AlertaEstoqueBaixo) => (
                  <li key={`estoque-${alerta.insumoId}`}>
                    <div
                      className={`rounded-xl px-3 py-2 text-sm ${
                        alerta.nivel === "critico" ? "bg-red-50 text-red-800" : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">{alerta.insumoNome}</span>
                        <span className="shrink-0 text-xs">
                          {alerta.estoqueAtual} {alerta.unidade}
                        </span>
                      </div>
                      <p className="text-xs">{alerta.nivel === "critico" ? "Prestes a acabar" : "Estoque baixo"}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>

      <button
        type="button"
        onClick={() => setAberto((v) => !v)}
        aria-label={`Alertas da operação (${total})`}
        aria-expanded={aberto}
        aria-controls={painelId}
        className="pointer-events-auto relative grid h-14 w-14 place-items-center rounded-full border border-amber-300 bg-amber-100 text-amber-900 shadow-[0_8px_24px_rgba(120,53,15,0.24)] transition hover:bg-amber-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600 focus-visible:ring-offset-2 motion-safe:hover:-translate-y-1"
      >
        <LuBellRing aria-hidden className="h-6 w-6" />
        <span aria-hidden className="absolute -right-1 -top-1 flex h-6 min-w-6 items-center justify-center rounded-full bg-red-700 px-1 text-xs font-bold text-white ring-2 ring-white">
          {total > 99 ? "99+" : total}
        </span>
      </button>
    </div>
  );
}
