import ConfigurarImpressoras from "../components/ConfigurarImpressoras";
import EmailRelatoriosConfig from "../components/EmailRelatoriosConfig";
import AtalhosDaTela from "../components/AtalhosDaTela";
import { useEffect, useState } from "react";
import type {
  BackupInfo,
  ConfiguracaoPix,
  DestinoImpressora,
  FilaImpressaoJob,
  Impressora,
  ImpressoraEncontrada,
  Mesa,
  PortaSerialEncontrada,
  PrevisaoSaborDemanda,
  SugestaoCombo,
  TipoConexaoImpressora,
} from "@castelinho/shared";
import { useNavegacaoStore } from "../store/useNavegacaoStore";
import { formatCentavos } from "../lib/shared-runtime";
import { Badge, Banner, Button, Card, Field, PageHeader, Select, TextInput } from "../components/ui";

const PIX_VAZIO: ConfiguracaoPix = { chave: "", nomeRecebedor: "", cidade: "" };
const FRASE_CONFIRMACAO_RESTAURAR = "RESTAURAR";

function formatarTamanho(bytes: number): string {
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(0)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

const STATUS_LABEL: Record<FilaImpressaoJob["status"], string> = {
  pendente: "Pendente",
  enviando: "Enviando…",
  impresso: "Impresso",
  falhou: "Falhou",
};

export default function ConfiguracoesScreen(): JSX.Element {
  const fecharConfiguracoes = useNavegacaoStore((s) => s.fecharConfiguracoes);
  const [fila, setFila] = useState<FilaImpressaoJob[]>([]);
  const [reimprimindoId, setReimprimindoId] = useState<number | null>(null);
  const [pix, setPix] = useState<ConfiguracaoPix>(PIX_VAZIO);
  const [salvandoPix, setSalvandoPix] = useState(false);
  const [mensagemPix, setMensagemPix] = useState<string | null>(null);
  const [backups, setBackups] = useState<BackupInfo[]>([]);
  const [criandoBackup, setCriandoBackup] = useState(false);
  const [mensagemBackup, setMensagemBackup] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [backupParaRestaurar, setBackupParaRestaurar] = useState<string | null>(null);
  const [pastaSecundaria, setPastaSecundaria] = useState<string | null>(null);
  const [escolhendoPasta, setEscolhendoPasta] = useState(false);
  const [autostart, setAutostart] = useState(false);
  const [salvandoAutostart, setSalvandoAutostart] = useState(false);
  const [confirmacaoRestaurar, setConfirmacaoRestaurar] = useState("");
  const [restaurando, setRestaurando] = useState(false);
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [imprimindoMesaId, setImprimindoMesaId] = useState<number | null>(null);
  const [mensagemMesa, setMensagemMesa] = useState<{
    mesaId: number;
    tipo: "ok" | "aviso" | "erro";
    texto: string;
  } | null>(null);
  const [combos, setCombos] = useState<SugestaoCombo[]>([]);
  const [previsaoDemanda, setPrevisaoDemanda] = useState<PrevisaoSaborDemanda[]>([]);

  function carregarFila(): void {
    window.castelinho.impressao.listarFila().then(setFila);
  }

  function carregarBackups(): void {
    window.castelinho.backup.listar().then(setBackups);
  }

  async function escolherPastaSecundaria(): Promise<void> {
    setEscolhendoPasta(true);
    const resultado = await window.castelinho.backup.escolherPastaSecundaria();
    setEscolhendoPasta(false);
    if (!resultado.ok) {
      setMensagemBackup({ tipo: "erro", texto: resultado.mensagem });
      return;
    }
    if (resultado.dado != null) setPastaSecundaria(resultado.dado);
  }

  async function alternarAutostart(ativo: boolean): Promise<void> {
    setAutostart(ativo);
    setSalvandoAutostart(true);
    const resultado = await window.castelinho.configuracoes.autostartDefinir(ativo);
    setSalvandoAutostart(false);
    if (!resultado.ok) setAutostart(!ativo);
  }

  useEffect(() => {

    carregarFila();
    carregarBackups();
    window.castelinho.backup.buscarPastaSecundaria().then(setPastaSecundaria);
    window.castelinho.configuracoes.autostartStatus().then(setAutostart);

    window.castelinho.configuracoes.buscarPix().then(setPix);
    window.castelinho.mesas.listar().then(setMesas);
    window.castelinho.combos.sugerir().then(setCombos);
    window.castelinho.previsaoDemanda.buscar().then(setPrevisaoDemanda);
  }, []);

  async function imprimirFichaDaMesa(mesaId: number): Promise<void> {
    setImprimindoMesaId(mesaId);
    setMensagemMesa(null);
    const resultado = await window.castelinho.impressao.imprimirFichaMesa(mesaId);
    setImprimindoMesaId(null);
    if (!resultado.ok) {
      setMensagemMesa({ mesaId, tipo: "erro", texto: resultado.mensagem });
      return;
    }
    setMensagemMesa(
      resultado.dado.impresso
        ? { mesaId, tipo: "ok", texto: "Ficha impressa." }
        : { mesaId, tipo: "aviso", texto: resultado.dado.mensagem ?? "Ficou na fila de impressão." },
    );
  }

  async function salvarPix(): Promise<void> {
    setSalvandoPix(true);
    setMensagemPix(null);
    const resultado = await window.castelinho.configuracoes.salvarPix(pix);
    setSalvandoPix(false);
    if (!resultado.ok) {
      setMensagemPix(resultado.mensagem);
      return;
    }
    setMensagemPix("Salvo.");
    setTimeout(() => setMensagemPix(null), 2000);
  }

  async function criarBackupAgora(): Promise<void> {
    setCriandoBackup(true);
    setMensagemBackup(null);
    const resultado = await window.castelinho.backup.criarAgora();
    setCriandoBackup(false);
    if (!resultado.ok) {
      setMensagemBackup({ tipo: "erro", texto: resultado.mensagem });
      return;
    }
    setMensagemBackup({ tipo: "ok", texto: "Backup criado." });
    carregarBackups();
    setTimeout(() => setMensagemBackup(null), 2000);
  }

  async function abrirPastaDeBackups(): Promise<void> {
    const resultado = await window.castelinho.backup.abrirPasta();
    if (!resultado.ok) setMensagemBackup({ tipo: "erro", texto: resultado.mensagem });
  }

  function pedirConfirmacaoRestaurar(nomeArquivo: string): void {
    setMensagemBackup(null);
    setBackupParaRestaurar(nomeArquivo);
    setConfirmacaoRestaurar("");
  }

  async function confirmarRestaurar(): Promise<void> {
    if (!backupParaRestaurar) return;
    setRestaurando(true);
    // Se a restauração der certo, o processo principal reinicia o app sozinho
    // antes desta promise resolver de verdade — este código só roda em caso de falha.
    const resultado = await window.castelinho.backup.restaurar(backupParaRestaurar);
    setRestaurando(false);
    if (!resultado.ok) {
      setMensagemBackup({ tipo: "erro", texto: resultado.mensagem });
    }
  }

  async function reimprimir(jobId: number): Promise<void> {
    setReimprimindoId(jobId);
    await window.castelinho.impressao.reimprimir(jobId);
    setReimprimindoId(null);
    carregarFila();
  }
  const jobsComProblema = fila.filter((job) => job.status === "falhou");

  return (
    <div className="flex h-full flex-col bg-neutral-50">
      <PageHeader title="Configurar PDV" onVoltar={fecharConfiguracoes} />

      <main className="flex-1 overflow-y-auto p-6">
        <AtalhosDaTela atalhos={[
          { id: "impressoras", rotulo: "Configurar impressoras" },
          { id: "qr-mesas", rotulo: "Imprimir QR das mesas" },
          { id: "pix", rotulo: "Configurar Pix" },
          { id: "email-relatorios", rotulo: "E-mail dos relatórios" },
          { id: "backup", rotulo: "Fazer ou restaurar backup" },
          { id: "sistema", rotulo: "Configurar inicialização" },
        ]} />
        <ConfigurarImpressoras onMudanca={carregarFila}/>

        <Card id="qr-mesas" tabIndex={-1} className="mb-8 max-w-xl">
          <h2 className="mb-1 text-base font-bold tracking-tight text-neutral-800">Imprimir QR das mesas</h2>
          <p className="mb-4 text-xs text-neutral-500">
            Imprime uma ficha com QR code pra colar na mesa — o cliente aponta a câmera do celular, vê o
            cardápio e pode chamar o garçom, sem instalar nada.
          </p>
          {mesas.length === 0 ? (
            <p className="text-sm text-neutral-500">Nenhuma mesa cadastrada.</p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {mesas.map((mesa) => (
                <li key={mesa.id} className="flex items-center justify-between gap-3 py-2">
                  <div>
                    <span className="font-medium text-neutral-800">Mesa {mesa.numero}</span>
                    {mensagemMesa?.mesaId === mesa.id && (
                      <p
                        className={`text-xs ${
                          mensagemMesa.tipo === "erro"
                            ? "text-red-600"
                            : mensagemMesa.tipo === "aviso"
                              ? "text-amber-600"
                              : "text-emerald-600"
                        }`}
                      >
                        {mensagemMesa.texto}
                      </p>
                    )}
                  </div>
                  <Button
                    size="sm"
                    className="shrink-0"
                    onClick={() => imprimirFichaDaMesa(mesa.id)}
                    disabled={imprimindoMesaId != null}
                  >
                    {imprimindoMesaId === mesa.id ? "Imprimindo…" : "Imprimir ficha"}
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card id="pix" tabIndex={-1} className="mb-8 max-w-xl">
          <h2 className="mb-1 text-base font-bold tracking-tight text-neutral-800">Configurar recebimento por Pix</h2>
          <p className="mb-4 text-xs text-neutral-500">
            Preenchendo a chave, os recibos de fechamento passam a sair com QR code de pagamento (seção 6.6).
            Deixe a chave em branco pra desligar o QR code.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Chave Pix">
              <TextInput
                value={pix.chave}
                onChange={(e) => setPix({ ...pix, chave: e.target.value })}
                placeholder="CPF, e-mail, telefone ou chave aleatória"
              />
            </Field>
            <Field label="Nome do recebedor">
              <TextInput
                value={pix.nomeRecebedor}
                onChange={(e) => setPix({ ...pix, nomeRecebedor: e.target.value })}
                placeholder="Pizzaria Castelinho"
              />
            </Field>
            <Field label="Cidade">
              <TextInput
                value={pix.cidade}
                onChange={(e) => setPix({ ...pix, cidade: e.target.value })}
                placeholder="Sua cidade"
              />
            </Field>
          </div>
          <div className="mt-4 flex items-center gap-3">
            <Button variant="secondary" onClick={salvarPix} disabled={salvandoPix}>
              {salvandoPix ? "Salvando…" : "Salvar"}
            </Button>
            {mensagemPix && <span className="text-sm text-neutral-600">{mensagemPix}</span>}
          </div>
        </Card>

        <EmailRelatoriosConfig />

        <Card id="backup" tabIndex={-1} className="mb-8 max-w-xl">
          <h2 className="mb-1 text-base font-bold tracking-tight text-neutral-800">Fazer ou restaurar backup</h2>
          <p className="mb-4 text-xs text-neutral-500">
            Um backup é feito sozinho ao abrir o app, a cada 30 minutos e no fechamento do caixa (os últimos 14
            dias ficam guardados). Também dá pra forçar um agora ou restaurar um backup antigo se algo der errado.
          </p>

          {mensagemBackup && (
            <Banner tone={mensagemBackup.tipo === "erro" ? "error" : "success"} className="mb-3">
              {mensagemBackup.texto}
            </Banner>
          )}

          <div className="mb-4 flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={criarBackupAgora} disabled={criandoBackup}>
              {criandoBackup ? "Salvando…" : "Fazer backup agora"}
            </Button>
            <Button variant="neutral" className="flex-1" onClick={abrirPastaDeBackups}>
              Abrir pasta de backups
            </Button>
          </div>

          <div className="mb-4 rounded-xl bg-neutral-50 p-3">
            <p className="mb-1 text-xs font-semibold text-neutral-600">Pasta secundária (rede/pendrive)</p>
            <p className="mb-2 text-xs text-neutral-500">
              Opcional: cada backup também é copiado pra essa pasta. Se ela estiver desconectada na hora (pendrive
              fora, rede fora do ar), o backup local acontece normalmente mesmo assim.
            </p>
            <div className="flex items-center gap-3">
              <span className="min-w-0 flex-1 truncate text-sm text-neutral-700">
                {pastaSecundaria ?? "Nenhuma configurada"}
              </span>
              <Button variant="ghost" size="sm" onClick={escolherPastaSecundaria} disabled={escolhendoPasta}>
                {escolhendoPasta ? "…" : "Escolher pasta…"}
              </Button>
            </div>
          </div>

          {backups.length === 0 ? (
            <p className="text-sm text-neutral-500">Nenhum backup ainda.</p>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {backups.map((backup) => (
                <li key={backup.nomeArquivo} className="py-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-neutral-800">
                        {new Date(backup.criadoEm).toLocaleString("pt-BR")}
                      </p>
                      <p className="text-xs text-neutral-500">{formatarTamanho(backup.tamanhoBytes)}</p>
                    </div>
                    <Button size="sm" className="shrink-0" onClick={() => pedirConfirmacaoRestaurar(backup.nomeArquivo)}>
                      Restaurar
                    </Button>
                  </div>

                  {backupParaRestaurar === backup.nomeArquivo && (
                    <div className="mt-2 space-y-2 rounded-xl bg-red-50 p-3">
                      <p className="text-sm text-red-800">
                        Isso vai <strong>substituir todos os dados atuais</strong> pelo estado salvo em{" "}
                        {new Date(backup.criadoEm).toLocaleString("pt-BR")}, e o app vai reiniciar. Uma cópia de
                        segurança do estado de agora é feita antes, mas essa ação não é trivial de desfazer.
                      </p>
                      <TextInput
                        value={confirmacaoRestaurar}
                        onChange={(e) => setConfirmacaoRestaurar(e.target.value)}
                        placeholder={`Digite ${FRASE_CONFIRMACAO_RESTAURAR} para confirmar`}
                        className="h-10 border-red-300"
                      />
                      <div className="flex gap-2">
                        <Button variant="ghost" className="flex-1" onClick={() => setBackupParaRestaurar(null)}>
                          Cancelar
                        </Button>
                        <Button
                          variant="danger"
                          className="flex-1"
                          onClick={confirmarRestaurar}
                          disabled={
                            restaurando || confirmacaoRestaurar.trim().toUpperCase() !== FRASE_CONFIRMACAO_RESTAURAR
                          }
                        >
                          {restaurando ? "Restaurando…" : "Restaurar e reiniciar"}
                        </Button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card id="sistema" tabIndex={-1} className="mb-8 max-w-xl">
          <h2 className="mb-1 text-base font-bold tracking-tight text-neutral-800">Sistema</h2>
          <p className="mb-4 text-xs text-neutral-500">
            Deixa o Castelinho PDV pronto assim que o computador liga, sem precisar abrir na mão.
          </p>
          <label className="flex items-center gap-2 text-sm text-neutral-700">
            <input
              type="checkbox"
              checked={autostart}
              onChange={(e) => alternarAutostart(e.target.checked)}
              disabled={salvandoAutostart}
              className="h-5 w-5"
            />
            Iniciar automaticamente com o Windows
          </label>
        </Card>

        <section>
          <h2 className="mb-3 flex items-center gap-2 text-lg font-bold tracking-tight text-neutral-800">
            Fila de impressão
            {jobsComProblema.length > 0 && <Badge tone="danger">{jobsComProblema.length} com problema</Badge>}
          </h2>
          {fila.length === 0 ? (
            <p className="text-sm text-neutral-500">Nenhum job de impressão ainda.</p>
          ) : (
            <ul className="space-y-2">
              {fila.map((job) => (
                <li key={job.id}>
                  <Card className="flex items-center justify-between p-4">
                    <div>
                      <p className="text-sm font-semibold text-neutral-800">
                        {job.impressoraNome} · {job.tipo}
                        {job.comandaId != null ? ` · comanda #${job.comandaId}` : ""}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {STATUS_LABEL[job.status]}
                        {job.tentativas > 0 ? ` · ${job.tentativas}/3 tentativas` : ""}
                        {job.ultimoErro ? ` · ${job.ultimoErro}` : ""}
                      </p>
                    </div>
                    {job.status === "falhou" && (
                      <Button size="sm" onClick={() => reimprimir(job.id)} disabled={reimprimindoId != null}>
                        {reimprimindoId === job.id ? "Reimprimindo…" : "Reimprimir"}
                      </Button>
                    )}
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="mb-1 text-lg font-bold tracking-tight text-neutral-800">Sugestões de combo</h2>
          <p className="mb-3 text-xs text-neutral-500">
            Pares de itens que costumam sair juntos, mas ainda não viraram combo — preço somado e sugerido são
            calculados a partir do histórico real de vendas, sem inventar margem.
          </p>
          {combos.length === 0 ? (
            <p className="text-sm text-neutral-500">Sem histórico suficiente ainda pra sugerir combos.</p>
          ) : (
            <ul className="space-y-2">
              {combos.map((combo, indice) => (
                <li key={indice}>
                  <Card className="p-4">
                    <p className="text-sm font-semibold text-neutral-800">
                      {combo.descricaoA} + {combo.descricaoB}
                    </p>
                    <p className="text-xs text-neutral-500">Saíram juntos {combo.vezes}x no histórico</p>
                    <div className="mt-2 flex flex-wrap gap-4 text-sm">
                      <span className="text-neutral-500">
                        Avulso: <strong className="text-neutral-700">{formatCentavos(combo.precoAvulsoSomadoCentavos)}</strong>
                      </span>
                      <span className="text-neutral-500">
                        Combo sugerido:{" "}
                        <strong className="text-castelinho-vermelho">
                          {formatCentavos(combo.precoComboSugeridoCentavos)}
                        </strong>
                      </span>
                      <span className="text-neutral-500">
                        Economia do cliente: {formatCentavos(combo.economiaClienteCentavos)}
                      </span>
                    </div>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h2 className="mb-1 text-lg font-bold tracking-tight text-neutral-800">Previsão de demanda</h2>
          <p className="mb-3 text-xs text-neutral-500">
            Quantas pizzas de cada sabor pré-preparar agora, com base no histórico do mesmo dia da semana e
            horário parecido.
          </p>
          {previsaoDemanda.length === 0 ? (
            <p className="text-sm text-neutral-500">Sem histórico suficiente ainda pra esse dia/horário.</p>
          ) : (
            <ul className="space-y-2">
              {previsaoDemanda.map((previsao) => (
                <li key={previsao.saborNome}>
                  <Card className="flex items-center justify-between p-4">
                    <div>
                      <p className="text-sm font-semibold text-neutral-800">{previsao.saborNome}</p>
                      <p className="text-xs text-neutral-500">
                        Média de {previsao.mediaPorDia}/dia · {previsao.diasComDados} dias parecidos no histórico
                      </p>
                    </div>
                    <Badge tone="info">Preparar {previsao.sugestaoPreparoUnidades}</Badge>
                  </Card>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
