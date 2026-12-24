import { useEffect, useState } from "react";
import QRCode from "qrcode";
import type { DiagnosticoRede, FilaImpressaoJob, Impressora, NivelDeLog, PortaSerialEncontrada } from "@castelinho/shared";
import { NIVEIS_DE_LOG } from "@castelinho/shared/dist/types";
import { useNavegacaoStore } from "../store/useNavegacaoStore";
import { Badge, Banner, Button, Card, EmptyState, PageHeader, Select } from "../components/ui";

const ATUALIZACAO_MS = 5000;

const DESTINO_LABEL: Record<Impressora["destino"], string> = {
  cozinha: "Cozinha",
  bar: "Bar",
  caixa: "Caixa / Cliente",
  entrega: "Entregador",
};

const NIVEL_LOG_LABEL: Record<NivelDeLog, string> = {
  error: "Erro",
  warn: "Aviso",
  info: "Info",
  debug: "Debug",
};

export default function DiagnosticoScreen(): JSX.Element {
  const fecharDiagnostico = useNavegacaoStore((s) => s.fecharDiagnostico);

  const [rede, setRede] = useState<DiagnosticoRede | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [impressoras, setImpressoras] = useState<Impressora[]>([]);
  const [fila, setFila] = useState<FilaImpressaoJob[]>([]);
  const [portasSeriais, setPortasSeriais] = useState<PortaSerialEncontrada[]>([]);
  const [atualizandoIp, setAtualizandoIp] = useState(false);
  const [mensagemIp, setMensagemIp] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [nivelDeLog, setNivelDeLog] = useState<NivelDeLog>("info");
  const [salvandoNivelDeLog, setSalvandoNivelDeLog] = useState(false);

  useEffect(() => {
    function carregar(): void {
      window.castelinho.diagnostico.buscarRede().then(setRede);
      window.castelinho.impressoras.listar().then(setImpressoras);
      window.castelinho.impressao.listarFila().then(setFila);
    }
    carregar();
    window.castelinho.impressoras.listarPortasSeriais().then(setPortasSeriais);
    window.castelinho.logs.nivelAtual().then(setNivelDeLog);
    const intervalo = setInterval(carregar, ATUALIZACAO_MS);
    return () => clearInterval(intervalo);
  }, []);

  async function alterarNivelDeLog(nivel: NivelDeLog): Promise<void> {
    setSalvandoNivelDeLog(true);
    const resultado = await window.castelinho.logs.definirNivel(nivel);
    setSalvandoNivelDeLog(false);
    if (resultado.ok) setNivelDeLog(nivel);
  }

  function abrirPastaDeLogs(): void {
    window.castelinho.logs.abrirPasta();
  }

  useEffect(() => {
    if (!rede?.urlDisplay) {
      setQrDataUrl(null);
      return;
    }
    QRCode.toDataURL(rede.urlDisplay, { margin: 1, width: 180 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(null));
  }, [rede?.urlDisplay]);

  async function atualizarIpFicha(): Promise<void> {
    setAtualizandoIp(true);
    setMensagemIp(null);
    const resultado = await window.castelinho.diagnostico.atualizarIpFicha();
    setAtualizandoIp(false);
    if (!resultado.ok) {
      setMensagemIp({ tipo: "erro", texto: resultado.mensagem });
      return;
    }
    setMensagemIp({
      tipo: "ok",
      texto: `IP fixado agora em ${resultado.dado}. Reimprima as fichas das mesas em Configurações.`,
    });
    window.castelinho.diagnostico.buscarRede().then(setRede);
  }

  const ultimoJobPorImpressora = new Map<number, FilaImpressaoJob>();
  for (const job of fila) {
    if (!ultimoJobPorImpressora.has(job.impressoraId)) ultimoJobPorImpressora.set(job.impressoraId, job);
  }
  const ultimosErros = fila.filter((job) => job.status === "falhou").slice(0, 5);

  return (
    <div className="flex h-full flex-col bg-neutral-50">
      <PageHeader title="Verificar conexão e impressoras" onVoltar={fecharDiagnostico} />

      <main className="flex-1 overflow-y-auto p-6">
        <div className="grid gap-4 lg:grid-cols-2">
          <Card>
            <h2 className="mb-3 text-base font-bold tracking-tight text-neutral-800">Rede local</h2>
            {!rede ? (
              <p className="text-sm text-neutral-500">Carregando…</p>
            ) : (
              <>
                {(() => {
                  const ipAtual = rede.ipsLocais[0] ?? null;
                  const divergente = rede.ipFicha != null && ipAtual != null && ipAtual !== rede.ipFicha;
                  return (
                    divergente && (
                      <Banner tone="warning" className="mb-3">
                        O IP desta rede mudou de <span className="font-mono">{rede.ipFicha}</span> pra{" "}
                        <span className="font-mono">{ipAtual}</span>. Os QR codes já impressos nas mesas podem
                        ter parado de funcionar — atualize e reimprima as fichas.
                      </Banner>
                    )
                  );
                })()}
                {mensagemIp && (
                  <Banner tone={mensagemIp.tipo === "erro" ? "error" : "success"} className="mb-3">
                    {mensagemIp.texto}
                  </Banner>
                )}
                <div className="flex items-start gap-4">
                  <div className="flex-1 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-neutral-500">IP fixado nos QR codes</span>
                      <span className="font-mono font-medium text-neutral-800">
                        {rede.ipFicha ?? "não encontrado"}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Porta</span>
                      <span className="font-mono font-medium text-neutral-800">{rede.porta}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Descoberta mDNS (_castelinho._tcp)</span>
                      <Badge tone={rede.mdnsAtivo ? "success" : "neutral"}>
                        {rede.mdnsAtivo ? "Anunciando" : "Desligada"}
                      </Badge>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-neutral-500">Clientes conectados (TV/tablet)</span>
                      <span className="font-semibold text-neutral-800">{rede.clientesConectados}</span>
                    </div>
                    {rede.urlDisplay && (
                      <p className="pt-1 text-xs text-neutral-500">
                        Aponte a câmera de um tablet ou abra a URL no navegador da TV:{" "}
                        <span className="font-mono">{rede.urlDisplay}</span>
                      </p>
                    )}
                    <p className="pt-1 text-xs text-neutral-400">
                      Esse IP fica fixo (mesmo que a rede reatribua outro pro computador) pra reimprimir uma
                      ficha de mesa nunca gerar um QR diferente do que já está colado. Se a rede mudou de
                      verdade, atualize e reimprima as fichas.
                    </p>
                    <Button variant="ghost" size="sm" onClick={atualizarIpFicha} disabled={atualizandoIp}>
                      {atualizandoIp ? "Atualizando…" : "Atualizar IP fixado"}
                    </Button>
                  </div>
                  {qrDataUrl && (
                    <img
                      src={qrDataUrl}
                      alt="QR code para conectar tablet ou TV"
                      className="h-32 w-32 shrink-0 rounded-xl ring-1 ring-neutral-900/[0.06]"
                    />
                  )}
                </div>
              </>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 text-base font-bold tracking-tight text-neutral-800">Impressoras</h2>
            {impressoras.length === 0 ? (
              <EmptyState>Nenhuma impressora configurada.</EmptyState>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {impressoras.map((impressora) => {
                  const ultimoJob = ultimoJobPorImpressora.get(impressora.id);
                  const tone =
                    ultimoJob?.status === "falhou"
                      ? "danger"
                      : ultimoJob?.status === "impresso"
                        ? "success"
                        : "neutral";
                  return (
                    <li key={impressora.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                      <div>
                        <p className="font-medium text-neutral-800">
                          {DESTINO_LABEL[impressora.destino]} · {impressora.nome}
                        </p>
                        <p className="text-xs text-neutral-500">
                          {impressora.tipoConexao === "windows"
                            ? `Windows / USB — ${impressora.nomeWindows ?? "selecione a impressora"}`
                            : impressora.tipoConexao === "rede"
                            ? `Rede — ${impressora.host}:${impressora.porta}`
                            : `Bluetooth/serial — ${impressora.caminhoSerial ?? "sem porta"}`}
                        </p>
                      </div>
                      <Badge tone={tone}>
                        {ultimoJob ? (ultimoJob.status === "falhou" ? "Falhou" : "OK") : "Sem jobs ainda"}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 text-base font-bold tracking-tight text-neutral-800">
              Portas Bluetooth / seriais detectadas
            </h2>
            {portasSeriais.length === 0 ? (
              <EmptyState>
                Nenhuma porta COM encontrada. Pareie a impressora no Bluetooth do Windows e volte aqui.
              </EmptyState>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {portasSeriais.map((porta) => (
                  <li key={porta.caminho} className="py-2 text-sm">
                    <p className="font-mono font-medium text-neutral-800">{porta.caminho}</p>
                    {porta.fabricante && <p className="text-xs text-neutral-500">{porta.fabricante}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <h2 className="mb-3 text-base font-bold tracking-tight text-neutral-800">Últimos erros de impressão</h2>
            {ultimosErros.length === 0 ? (
              <EmptyState>Nenhum erro registrado.</EmptyState>
            ) : (
              <ul className="divide-y divide-neutral-100">
                {ultimosErros.map((job) => (
                  <li key={job.id} className="py-2 text-sm">
                    <p className="font-medium text-neutral-800">
                      {job.impressoraNome} · {job.tipo}
                    </p>
                    <p className="text-xs text-red-600">{job.ultimoErro}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <h2 className="mb-1 text-base font-bold tracking-tight text-neutral-800">Registros do sistema</h2>
            <p className="mb-4 text-xs text-neutral-500">
              Ficam gravados em disco e rotacionam sozinhos — útil pra investigar um problema depois que ele já
              passou.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2 text-sm text-neutral-700">
                Nível
                <Select
                  value={nivelDeLog}
                  onChange={(e) => alterarNivelDeLog(e.target.value as NivelDeLog)}
                  disabled={salvandoNivelDeLog}
                  className="h-9 w-32"
                >
                  {NIVEIS_DE_LOG.map((nivel) => (
                    <option key={nivel} value={nivel}>
                      {NIVEL_LOG_LABEL[nivel]}
                    </option>
                  ))}
                </Select>
              </label>
              <Button variant="neutral" size="sm" onClick={abrirPastaDeLogs}>
                Abrir pasta de logs
              </Button>
            </div>
          </Card>
        </div>
      </main>
    </div>
  );
}
