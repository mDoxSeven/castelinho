import { ipcMain } from "electron";
import {
  IPC,
  loginInputSchema,
  type AbrirComandaPayload,
  type AceitarPedidoSugeridoResultado,
  type AjustarEstoqueInput,
  type AlertasOperacionais,
  type AtualizarInsumoInput,
  type BackupInfo,
  type BairroTaxa,
  type CaixaSessao,
  type Cardapio,
  type CelulaMapaCalor,
  type Cliente,
  type Comanda,
  type ComandaComItens,
  type ComandaItem,
  type ConfiguracaoPix,
  type ConfiguracoesPrecificacao,
  type DadosEntregaInput,
  type DiagnosticoRede,
  type Endereco,
  type EntidadeFichaTecnica,
  type EntregaRoteirizada,
  type EstatisticaPreparo,
  type FechamentoComandaResultado,
  type FechamentoDoDia,
  type FecharComandaInput,
  type FilaImpressaoJob,
  type HistoricoPreco,
  type Impressora,
  type ImpressoraEncontrada,
  type ImprimirResultado,
  type ItemFichaTecnica,
  type ItemStatus,
  type LancamentoFuncionario,
  type LoginResultado,
  type Mesa,
  type MovimentoCaixa,
  type MovimentoEstoqueRelatorio,
  type NovaBordaInput,
  type NovaCategoriaInput,
  type NovoAdicionalInput,
  type NovoClienteInput,
  type NovoEnderecoInput,
  type NovoInsumoInput,
  type NovoLancamentoFuncionarioInput,
  type NovoItemPizzaInput,
  type NovoItemProdutoInput,
  type NovoProdutoInput,
  type NovoSaborInput,
  type NovoTamanhoInput,
  type NivelDeLog,
  type PedidoDeSempre,
  type PedidoSugerido,
  type PortaSerialEncontrada,
  type PrevisaoSaborDemanda,
  type ProdutoAbc,
  type RankingSabor,
  type RegistrarMovimentoCaixaInput,
  type RelatorioOperador,
  type RelatorioBebidaEstoque,
  type ResumoFinanceiro,
  type Resultado,
  type SalvarBairroTaxaInput,
  type SalvarFichaTecnicaInput,
  type SalvarImpressoraInput,
  type StatusInsumo,
  type SugestaoCombo,
  type SugestaoUpsell,
  type Usuario,
  type VerificarPedidoDuplicadoInput,
} from "@castelinho/shared";
import {
  abrirCaixa,
  abrirComanda,
  aceitarPedidoSugerido,
  adicionarItemPizza,
  adicionarItemProduto,
  ajustarEstoque,
  atualizarPrecoAdicional,
  atualizarCliente,
  atualizarInsumo,
  atualizarPrecoBorda,
  atualizarPrecoProduto,
  atualizarPrecoSabor,
  atualizarStatusItem,
  autenticarPorPin,
  buscarCaixaAberta,
  buscarCardapio,
  buscarClientePorId,
  buscarClientePorTelefone,
  buscarClientes,
  buscarComandaAbertaPorMesa,
  buscarComandaComItens,
  buscarConfiguracaoPix,
  buscarConfiguracoesPrecificacao,
  buscarFichaTecnica,
  buscarPedidoDeSempre,
  calcularValorEsperadoCaixa,
  cancelarItem,
  criarAdicional,
  criarBorda,
  criarCategoria,
  criarCliente,
  criarEndereco,
  criarInsumo,
  criarProduto,
  criarSabor,
  criarTamanho,
  definirAtivoBairroTaxa,
  definirDisponibilidadeHoje,
  excluirAdicional,
  excluirBorda,
  excluirCliente,
  excluirInsumo,
  excluirProduto,
  excluirSabor,
  fecharCaixa,
  fecharComanda,
  fixarIpFicha,
  lerConfiguracaoOuPadrao,
  listarBairrosTaxa,
  listarComandasAbertas,
  listarEnderecosDoCliente,
  listarAlertasOperacionais,
  listarFila,
  listarFilaDeEntregas,
  curvaAbcDeProdutos,
  listarHistoricoPrecos,
  listarLancamentosFuncionarios,
  listarMovimentosEstoque,
  listarImpressoras,
  mapaDeCalorMovimento,
  rankingDeSabores,
  relatorioCancelamentosEDescontosPorOperador,
  tempoPreparoPorEstacao,
  relatorioFechamentoDoDia,
  relatorioBebidasEstoque,
  resumoFinanceiro,
  listarMesas,
  listarMovimentosCaixa,
  listarPedidosSugeridosPendentes,
  recusarPedidoSugerido,
  registrarAuditoria,
  registrarEvento,
  registrarMovimentoCaixa,
  registrarLancamentoFuncionario,
  salvarBairroTaxa,
  salvarConfiguracaoPix,
  salvarConfiguracoesPrecificacao,
  salvarFichaTecnica,
  preverDemandaDoDia,
  salvarImpressora,
  statusDosInsumos,
  sugerirCombosDoCardapio,
  sugerirUpsellParaComanda,
  verificarPedidoDuplicado,
  excluirLancamentoFuncionario,
} from "@castelinho/db";
import { autostartAtivo, definirAutostart } from "./autostart";
import { getDatabase } from "./db";
import { abrirPastaDeLogs, definirNivelDeLog, nivelDeLogAtual } from "./logger";
import { getUsuarioAtual, setUsuarioAtual } from "./session";
import {
  imprimirConta,
  imprimirCozinha,
  imprimirEntregador,
  imprimirFechamentoDoDia,
  imprimirFichaMesa,
  imprimirRecibo,
  imprimirRelatorioCaixa,
  obterOuFixarIpFicha,
  reimprimirJob,
} from "./printing";
import { exportarJanelaAtualComoPdf, salvarArquivoComDialogo } from "./exportacao";
import {
  abrirPastaBackups,
  buscarPastaBackupSecundaria,
  escolherPastaBackupSecundaria,
  fazerBackupAgora,
  listarBackups,
  restaurarBackup,
} from "./backup";
import { escanearImpressorasMdns, escanearImpressorasNaRede, listarIpsLocais, listarPortasSeriais } from "@castelinho/printing";
import { broadcastRealtime, clientesConectadosRealtime } from "./realtime";
import { mdnsAtivo } from "./mdns";

/** Operador precisa estar logado neste terminal para mexer em comandas. */
function exigirUsuarioLogado(): Usuario {
  const usuario = getUsuarioAtual();
  if (!usuario) {
    throw new Error("Nenhum operador logado neste terminal. Faça login novamente.");
  }
  return usuario;
}

/** Toda operação de caixa age sobre a sessão aberta no momento — só existe uma por vez (seção 5.6). */
function exigirCaixaAberta(): CaixaSessao {
  const caixa = buscarCaixaAberta(getDatabase());
  if (!caixa) {
    throw new Error("Abra o caixa antes de continuar.");
  }
  return caixa;
}

/**
 * Converte exceções de regra de negócio (packages/core e packages/db) em um
 * retorno estruturado — o renderer nunca recebe um erro cru do main process
 * (seção 9: mensagens em linguagem humana, nunca stack trace pro operador).
 */
function paraResultado<T>(fn: () => T): Resultado<T> {
  try {
    return { ok: true, dado: fn() };
  } catch (err) {
    return { ok: false, mensagem: err instanceof Error ? err.message : "Erro inesperado." };
  }
}

async function paraResultadoAsync<T>(fn: () => Promise<T>): Promise<Resultado<T>> {
  try {
    return { ok: true, dado: await fn() };
  } catch (err) {
    return { ok: false, mensagem: err instanceof Error ? err.message : "Erro inesperado." };
  }
}

export function registerIpcHandlers(): void {
  ipcMain.handle(IPC.authLogin, (_event, payload): LoginResultado => {
    const parsed = loginInputSchema.safeParse(payload);
    if (!parsed.success) {
      return { ok: false, mensagem: "PIN inválido. Use de 4 a 6 dígitos." };
    }

    const db = getDatabase();
    const usuario = autenticarPorPin(db, parsed.data.pin);
    if (!usuario) {
      return { ok: false, mensagem: "PIN incorreto. Tente novamente." };
    }

    setUsuarioAtual(usuario);
    registrarEvento(db, "usuario.logou", { usuarioId: usuario.id, nome: usuario.nome }, usuario.id);
    registrarAuditoria(db, {
      usuarioId: usuario.id,
      acao: "login",
      entidade: "usuario",
      entidadeId: usuario.id,
    });
    return { ok: true, usuario };
  });

  ipcMain.handle(IPC.authLogout, (): void => {
    const usuario = getUsuarioAtual();
    if (usuario) {
      registrarEvento(getDatabase(), "usuario.saiu", { usuarioId: usuario.id }, usuario.id);
    }
    setUsuarioAtual(null);
  });

  ipcMain.handle(IPC.authSessaoAtual, (): Usuario | null => getUsuarioAtual());

  ipcMain.handle(IPC.mesasListar, (): Mesa[] => listarMesas(getDatabase()));

  ipcMain.handle(IPC.cardapioBuscar, (): Cardapio => buscarCardapio(getDatabase()));

  ipcMain.handle(
    IPC.cardapioAtualizarPrecoSabor,
    (_event, saborId: number, tamanhoId: number, precoCentavos: number): Resultado<void> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        atualizarPrecoSabor(getDatabase(), { saborId, tamanhoId, precoCentavos, usuarioId: usuario.id });
      }),
  );

  ipcMain.handle(
    IPC.cardapioAtualizarPrecoProduto,
    (_event, produtoId: number, tamanhoId: number, precoCentavos: number): Resultado<void> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        atualizarPrecoProduto(getDatabase(), { produtoId, tamanhoId, precoCentavos, usuarioId: usuario.id });
      }),
  );

  ipcMain.handle(
    IPC.cardapioAtualizarPrecoBorda,
    (_event, bordaId: number, precoCentavos: number): Resultado<void> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        atualizarPrecoBorda(getDatabase(), bordaId, precoCentavos, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.cardapioAtualizarPrecoAdicional,
    (_event, adicionalId: number, precoCentavos: number): Resultado<void> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        atualizarPrecoAdicional(getDatabase(), adicionalId, precoCentavos, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.cardapioExcluirSabor,
    (_event, saborId: number): Resultado<void> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        excluirSabor(getDatabase(), saborId, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.cardapioExcluirProduto,
    (_event, produtoId: number): Resultado<void> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        excluirProduto(getDatabase(), produtoId, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.cardapioExcluirBorda,
    (_event, bordaId: number): Resultado<void> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        excluirBorda(getDatabase(), bordaId, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.cardapioExcluirAdicional,
    (_event, adicionalId: number): Resultado<void> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        excluirAdicional(getDatabase(), adicionalId, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.cardapioCriarCategoria,
    (_event, input: NovaCategoriaInput): Resultado<number> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        return criarCategoria(getDatabase(), input, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.cardapioCriarSabor,
    (_event, input: NovoSaborInput): Resultado<number> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        return criarSabor(getDatabase(), input, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.cardapioCriarProduto,
    (_event, input: NovoProdutoInput): Resultado<number> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        return criarProduto(getDatabase(), input, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.cardapioCriarBorda,
    (_event, input: NovaBordaInput): Resultado<number> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        return criarBorda(getDatabase(), input, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.cardapioCriarAdicional,
    (_event, input: NovoAdicionalInput): Resultado<number> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        return criarAdicional(getDatabase(), input, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.cardapioCriarTamanho,
    (_event, input: NovoTamanhoInput): Resultado<number> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        return criarTamanho(getDatabase(), input, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.cardapioDefinirDisponibilidadeHoje,
    (_event, tipo: "sabor" | "produto", id: number, disponivel: boolean): Resultado<void> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        definirDisponibilidadeHoje(getDatabase(), tipo, id, disponivel, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.configuracoesPrecificacao,
    (): ConfiguracoesPrecificacao => buscarConfiguracoesPrecificacao(getDatabase()),
  );

  ipcMain.handle(
    IPC.configuracoesSalvarPrecificacao,
    (_event, input: ConfiguracoesPrecificacao): Resultado<void> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        salvarConfiguracoesPrecificacao(getDatabase(), input, usuario.id);
      }),
  );

  ipcMain.handle(IPC.configuracoesPix, (): ConfiguracaoPix => buscarConfiguracaoPix(getDatabase()));

  ipcMain.handle(
    IPC.configuracoesSalvarPix,
    (_event, input: ConfiguracaoPix): Resultado<void> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        salvarConfiguracaoPix(getDatabase(), input, usuario.id);
      }),
  );

  ipcMain.handle(IPC.configuracoesServidor, (): { porta: number } => ({
    porta: Number(lerConfiguracaoOuPadrao(getDatabase(), "server.port", "8420")),
  }));

  ipcMain.handle(IPC.configuracoesAutostartStatus, (): boolean => autostartAtivo());

  ipcMain.handle(
    IPC.configuracoesAutostartDefinir,
    (_event, ativo: boolean): Resultado<void> =>
      paraResultado(() => {
        exigirUsuarioLogado();
        definirAutostart(ativo);
      }),
  );

  ipcMain.handle(IPC.comandasAbrir, (_event, payload: AbrirComandaPayload): Resultado<Comanda> =>
    paraResultado(() => {
      const usuario = exigirUsuarioLogado();
      const comanda = abrirComanda(getDatabase(), {
        tipo: payload.tipo,
        mesaId: payload.mesaId,
        clienteId: payload.clienteId,
        enderecoId: payload.enderecoId,
        observacoes: payload.observacoes,
        usuarioAberturaId: usuario.id,
      });
      broadcastRealtime("comanda.aberta", { comandaId: comanda.id });
      return comanda;
    }),
  );

  ipcMain.handle(IPC.comandasListarAbertas, (): Comanda[] => listarComandasAbertas(getDatabase()));

  ipcMain.handle(
    IPC.comandasBuscarAbertaPorMesa,
    (_event, mesaId: number): Comanda | null => buscarComandaAbertaPorMesa(getDatabase(), mesaId),
  );

  ipcMain.handle(IPC.comandasBuscarComItens, (_event, comandaId: number): ComandaComItens | null => {
    try {
      return buscarComandaComItens(getDatabase(), comandaId);
    } catch {
      return null;
    }
  });

  ipcMain.handle(
    IPC.comandasAdicionarItemPizza,
    (_event, input: NovoItemPizzaInput): Resultado<ComandaItem> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        const item = adicionarItemPizza(getDatabase(), { ...input, criadoPorUsuarioId: usuario.id });
        broadcastRealtime("item.lancado", { comandaId: item.comandaId, itemId: item.id });
        return item;
      }),
  );

  ipcMain.handle(
    IPC.comandasAdicionarItemProduto,
    (_event, input: NovoItemProdutoInput): Resultado<ComandaItem> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        const item = adicionarItemProduto(getDatabase(), { ...input, criadoPorUsuarioId: usuario.id });
        broadcastRealtime("item.lancado", { comandaId: item.comandaId, itemId: item.id });
        return item;
      }),
  );

  ipcMain.handle(
    IPC.comandasCancelarItem,
    (_event, itemId: number, motivo: string): Resultado<void> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        cancelarItem(getDatabase(), itemId, motivo, usuario.id);
        broadcastRealtime("item.status_mudou", { itemId });
      }),
  );

  ipcMain.handle(
    IPC.comandasAtualizarStatusItem,
    (_event, itemId: number, status: ItemStatus): Resultado<ComandaItem> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        const item = atualizarStatusItem(getDatabase(), itemId, status, usuario.id);
        broadcastRealtime("item.status_mudou", { itemId: item.id, comandaId: item.comandaId });
        return item;
      }),
  );

  ipcMain.handle(
    IPC.comandasFechar,
    (_event, input: FecharComandaInput): Promise<Resultado<FechamentoComandaResultado>> =>
      paraResultadoAsync(async () => {
        const usuario = exigirUsuarioLogado();
        const resultado = fecharComanda(getDatabase(), input, usuario.id);
        broadcastRealtime("comanda.fechada", { comandaId: resultado.comanda.id });

        try {
          await imprimirRecibo(getDatabase(), resultado.comanda.id, resultado);
        } catch {
          // Impressão é melhor-esforço (seção 7.1): a comanda já fechou e o
          // pagamento já está registrado — sem impressora de caixa configurada
          // ainda, o operador só não recebe o cupom impresso agora.
        }

        return resultado;
      }),
  );

  ipcMain.handle(
    IPC.comandasVerificarDuplicado,
    (_event, input: VerificarPedidoDuplicadoInput): boolean => verificarPedidoDuplicado(getDatabase(), input),
  );

  ipcMain.handle(
    IPC.comandasSugerirUpsell,
    (_event, comandaId: number): SugestaoUpsell | null => sugerirUpsellParaComanda(getDatabase(), comandaId),
  );

  ipcMain.handle(IPC.caixaBuscarAberta, (): CaixaSessao | null => buscarCaixaAberta(getDatabase()));

  ipcMain.handle(
    IPC.caixaAbrir,
    (_event, valorAberturaCentavos: number): Resultado<CaixaSessao> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        return abrirCaixa(getDatabase(), valorAberturaCentavos, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.caixaFechar,
    (_event, valorInformadoCentavos: number): Promise<Resultado<CaixaSessao>> =>
      paraResultadoAsync(async () => {
        const usuario = exigirUsuarioLogado();
        const caixa = exigirCaixaAberta();
        const fechada = fecharCaixa(getDatabase(), caixa.id, valorInformadoCentavos, usuario.id);

        try {
          await imprimirRelatorioCaixa(getDatabase(), fechada);
        } catch {
          // Impressão é melhor-esforço (seção 7.1): o caixa já fechou —
          // sem impressora configurada, só o relatório impresso que não sai agora.
        }

        try {
          fazerBackupAgora();
        } catch {
          // Backup no fechamento de caixa (seção 10) também é melhor-esforço — falha de disco não pode travar o fechamento.
        }

        return fechada;
      }),
  );

  ipcMain.handle(
    IPC.caixaRegistrarMovimento,
    (_event, input: RegistrarMovimentoCaixaInput): Resultado<MovimentoCaixa> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        const caixa = exigirCaixaAberta();
        return registrarMovimentoCaixa(getDatabase(), caixa.id, input, usuario.id);
      }),
  );

  ipcMain.handle(IPC.caixaListarMovimentos, (): MovimentoCaixa[] => {
    const caixa = buscarCaixaAberta(getDatabase());
    return caixa ? listarMovimentosCaixa(getDatabase(), caixa.id) : [];
  });

  ipcMain.handle(
    IPC.caixaValorEsperado,
    (): Resultado<number> =>
      paraResultado(() => calcularValorEsperadoCaixa(getDatabase(), exigirCaixaAberta().id)),
  );

  ipcMain.handle(IPC.impressorasListar, (): Impressora[] => listarImpressoras(getDatabase()));

  ipcMain.handle(
    IPC.impressorasSalvar,
    (_event, input: SalvarImpressoraInput): Impressora => salvarImpressora(getDatabase(), input),
  );

  ipcMain.handle(IPC.impressorasEscanearRede, async (): Promise<ImpressoraEncontrada[]> => {
    const [daRede, doMdns] = await Promise.all([escanearImpressorasNaRede(), escanearImpressorasMdns()]);
    const porHost = new Map(daRede.map((encontrada) => [encontrada.host, encontrada]));
    for (const encontrada of doMdns) {
      if (!porHost.has(encontrada.host)) porHost.set(encontrada.host, encontrada);
    }
    return [...porHost.values()];
  });

  ipcMain.handle(
    IPC.impressorasListarPortasSeriais,
    (): Promise<PortaSerialEncontrada[]> => listarPortasSeriais(),
  );

  ipcMain.handle(
    IPC.impressaoImprimirCozinha,
    (_event, comandaId: number): Promise<Resultado<ImprimirResultado>> =>
      paraResultadoAsync(() => {
        exigirUsuarioLogado();
        return imprimirCozinha(getDatabase(), comandaId);
      }),
  );

  ipcMain.handle(
    IPC.impressaoImprimirConta,
    (_event, comandaId: number): Promise<Resultado<ImprimirResultado>> =>
      paraResultadoAsync(() => {
        exigirUsuarioLogado();
        return imprimirConta(getDatabase(), comandaId);
      }),
  );

  ipcMain.handle(
    IPC.impressaoImprimirEntregador,
    (_event, comandaId: number, dados: DadosEntregaInput): Promise<Resultado<ImprimirResultado>> =>
      paraResultadoAsync(() => {
        exigirUsuarioLogado();
        return imprimirEntregador(getDatabase(), comandaId, dados);
      }),
  );

  ipcMain.handle(
    IPC.impressaoImprimirFichaMesa,
    (_event, mesaId: number): Promise<Resultado<ImprimirResultado>> =>
      paraResultadoAsync(() => {
        exigirUsuarioLogado();
        return imprimirFichaMesa(getDatabase(), mesaId);
      }),
  );

  ipcMain.handle(IPC.impressaoListarFila, (): FilaImpressaoJob[] => listarFila(getDatabase()));

  ipcMain.handle(
    IPC.impressaoReimprimir,
    (_event, jobId: number): Promise<Resultado<void>> =>
      paraResultadoAsync(() => {
        exigirUsuarioLogado();
        return reimprimirJob(getDatabase(), jobId);
      }),
  );

  ipcMain.handle(
    IPC.backupCriarAgora,
    (): Resultado<void> =>
      paraResultado(() => {
        exigirUsuarioLogado();
        fazerBackupAgora();
      }),
  );

  ipcMain.handle(IPC.backupListar, (): BackupInfo[] => listarBackups());

  ipcMain.handle(IPC.backupAbrirPasta, (): Promise<Resultado<void>> => paraResultadoAsync(() => abrirPastaBackups()));

  ipcMain.handle(
    IPC.backupRestaurar,
    (_event, nomeArquivo: string): Resultado<void> =>
      paraResultado(() => {
        exigirUsuarioLogado();
        restaurarBackup(nomeArquivo);
      }),
  );

  ipcMain.handle(IPC.backupBuscarPastaSecundaria, (): string | null => buscarPastaBackupSecundaria());

  ipcMain.handle(
    IPC.backupEscolherPastaSecundaria,
    (): Promise<Resultado<string | null>> =>
      paraResultadoAsync(() => {
        const usuario = exigirUsuarioLogado();
        return escolherPastaBackupSecundaria(usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.clientesBuscarPorId,
    (_event, id: number): Cliente | null => buscarClientePorId(getDatabase(), id),
  );

  ipcMain.handle(
    IPC.clientesBuscarPorTelefone,
    (_event, telefone: string): Cliente | null => buscarClientePorTelefone(getDatabase(), telefone),
  );

  ipcMain.handle(
    IPC.clientesBuscar,
    (_event, termo?: string): Cliente[] => buscarClientes(getDatabase(), termo),
  );

  ipcMain.handle(
    IPC.clientesCriar,
    (_event, input: NovoClienteInput): Resultado<Cliente> =>
      paraResultado(() => {
        exigirUsuarioLogado();
        return criarCliente(getDatabase(), input);
      }),
  );

  ipcMain.handle(
    IPC.clientesAtualizar,
    (_event, id: number, input: NovoClienteInput): Resultado<Cliente> =>
      paraResultado(() => {
        exigirUsuarioLogado();
        return atualizarCliente(getDatabase(), id, input);
      }),
  );

  ipcMain.handle(
    IPC.clientesExcluir,
    (_event, id: number): Resultado<void> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        excluirCliente(getDatabase(), id, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.clientesBuscarPedidoDeSempre,
    (_event, clienteId: number): PedidoDeSempre | null => buscarPedidoDeSempre(getDatabase(), clienteId),
  );

  ipcMain.handle(
    IPC.clientesListarEnderecos,
    (_event, clienteId: number): Endereco[] => listarEnderecosDoCliente(getDatabase(), clienteId),
  );

  ipcMain.handle(
    IPC.clientesCriarEndereco,
    (_event, input: NovoEnderecoInput): Resultado<Endereco> =>
      paraResultado(() => {
        exigirUsuarioLogado();
        return criarEndereco(getDatabase(), input);
      }),
  );

  ipcMain.handle(IPC.bairrosListar, (): BairroTaxa[] => listarBairrosTaxa(getDatabase()));

  ipcMain.handle(
    IPC.bairrosSalvar,
    (_event, input: SalvarBairroTaxaInput): Resultado<BairroTaxa> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        return salvarBairroTaxa(getDatabase(), input, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.bairrosDefinirAtivo,
    (_event, id: number, ativo: boolean): Resultado<void> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        definirAtivoBairroTaxa(getDatabase(), id, ativo, usuario.id);
      }),
  );

  ipcMain.handle(IPC.diagnosticoBuscarRede, (): DiagnosticoRede => {
    const db = getDatabase();
    const ipsLocais = listarIpsLocais();
    const ipFicha = obterOuFixarIpFicha(db);
    const porta = Number(lerConfiguracaoOuPadrao(db, "server.port", "8420"));
    return {
      ipsLocais,
      ipFicha,
      porta,
      urlDisplay: ipFicha ? `http://${ipFicha}:${porta}/display/` : null,
      clientesConectados: clientesConectadosRealtime(),
      mdnsAtivo: mdnsAtivo(),
    };
  });

  ipcMain.handle(
    IPC.diagnosticoAtualizarIpFicha,
    (): Resultado<string> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        const [ip] = listarIpsLocais();
        if (!ip) throw new Error("Não foi possível descobrir o IP da rede local agora.");
        fixarIpFicha(getDatabase(), ip, usuario.id);
        return ip;
      }),
  );

  ipcMain.handle(
    IPC.pedidosSugeridosListarPendentes,
    (): PedidoSugerido[] => listarPedidosSugeridosPendentes(getDatabase()),
  );

  ipcMain.handle(
    IPC.pedidosSugeridosAceitar,
    (_event, pedidoId: number): Resultado<AceitarPedidoSugeridoResultado> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        const resultado = aceitarPedidoSugerido(getDatabase(), pedidoId, usuario.id);
        broadcastRealtime("pedido_sugerido.aceito", { pedidoId, comandaId: resultado.comandaId });
        return resultado;
      }),
  );

  ipcMain.handle(
    IPC.pedidosSugeridosRecusar,
    (_event, pedidoId: number): Resultado<void> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        recusarPedidoSugerido(getDatabase(), pedidoId, usuario.id);
        broadcastRealtime("pedido_sugerido.recusado", { pedidoId });
      }),
  );

  ipcMain.handle(
    IPC.alertasOperacionaisBuscar,
    (): AlertasOperacionais => listarAlertasOperacionais(getDatabase()),
  );

  ipcMain.handle(
    IPC.entregasListarFila,
    (): EntregaRoteirizada[] => listarFilaDeEntregas(getDatabase()),
  );

  ipcMain.handle(
    IPC.combosSugerir,
    (): SugestaoCombo[] => sugerirCombosDoCardapio(getDatabase()),
  );

  ipcMain.handle(
    IPC.previsaoDemandaBuscar,
    (): PrevisaoSaborDemanda[] => preverDemandaDoDia(getDatabase()),
  );

  ipcMain.handle(
    IPC.relatoriosHistoricoPrecos,
    (): HistoricoPreco[] => listarHistoricoPrecos(getDatabase()),
  );

  ipcMain.handle(
    IPC.relatoriosFechamentoDoDia,
    (_event, dataIso?: string): FechamentoDoDia => relatorioFechamentoDoDia(getDatabase(), dataIso),
  );

  ipcMain.handle(
    IPC.relatoriosRankingSabores,
    (): RankingSabor[] => rankingDeSabores(getDatabase()),
  );

  ipcMain.handle(
    IPC.relatoriosCurvaAbcProdutos,
    (): ProdutoAbc[] => curvaAbcDeProdutos(getDatabase()),
  );

  ipcMain.handle(
    IPC.relatoriosMapaDeCalor,
    (): CelulaMapaCalor[] => mapaDeCalorMovimento(getDatabase()),
  );

  ipcMain.handle(
    IPC.relatoriosTempoPreparo,
    (): EstatisticaPreparo[] => tempoPreparoPorEstacao(getDatabase()),
  );

  ipcMain.handle(
    IPC.relatoriosCancelamentosDescontos,
    (): RelatorioOperador[] => relatorioCancelamentosEDescontosPorOperador(getDatabase()),
  );

  ipcMain.handle(
    IPC.relatoriosResumoFinanceiro,
    (_event, dataInicio: string, dataFim: string): ResumoFinanceiro =>
      resumoFinanceiro(getDatabase(), dataInicio, dataFim),
  );

  ipcMain.handle(
    IPC.relatoriosFuncionariosListar,
    (_event, dataInicio: string, dataFim: string): LancamentoFuncionario[] =>
      listarLancamentosFuncionarios(getDatabase(), dataInicio, dataFim),
  );

  ipcMain.handle(
    IPC.relatoriosFuncionariosRegistrar,
    (_event, input: NovoLancamentoFuncionarioInput): Resultado<LancamentoFuncionario> =>
      paraResultado(() => registrarLancamentoFuncionario(getDatabase(), input, exigirUsuarioLogado().id)),
  );

  ipcMain.handle(
    IPC.relatoriosFuncionariosExcluir,
    (_event, id: number): Resultado<void> =>
      paraResultado(() => excluirLancamentoFuncionario(getDatabase(), id, exigirUsuarioLogado().id)),
  );

  ipcMain.handle(
    IPC.relatoriosImprimirFechamentoDoDia,
    (_event, dataIso: string): Promise<Resultado<ImprimirResultado>> =>
      paraResultadoAsync(() => imprimirFechamentoDoDia(getDatabase(), dataIso)),
  );

  ipcMain.handle(
    IPC.relatoriosExportarCsv,
    (_event, nomeSugerido: string, conteudo: string): Promise<Resultado<boolean>> =>
      paraResultadoAsync(() => salvarArquivoComDialogo(nomeSugerido, conteudo)),
  );

  ipcMain.handle(
    IPC.relatoriosExportarPdf,
    (_event, nomeSugerido: string): Promise<Resultado<boolean>> =>
      paraResultadoAsync(() => exportarJanelaAtualComoPdf(nomeSugerido)),
  );

  ipcMain.handle(IPC.estoqueListarInsumos, (): StatusInsumo[] => statusDosInsumos(getDatabase()));

  ipcMain.handle(
    IPC.estoqueCriarInsumo,
    (_event, input: NovoInsumoInput): Resultado<number> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        return criarInsumo(getDatabase(), input, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.estoqueAtualizarInsumo,
    (_event, id: number, input: AtualizarInsumoInput): Resultado<void> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        atualizarInsumo(getDatabase(), id, input, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.estoqueExcluirInsumo,
    (_event, id: number): Resultado<void> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        excluirInsumo(getDatabase(), id, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.estoqueAjustar,
    (_event, input: AjustarEstoqueInput): Resultado<void> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        ajustarEstoque(getDatabase(), input, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.estoqueBuscarFichaTecnica,
    (_event, entidadeTipo: EntidadeFichaTecnica, entidadeId: number): ItemFichaTecnica[] =>
      buscarFichaTecnica(getDatabase(), entidadeTipo, entidadeId),
  );

  ipcMain.handle(
    IPC.estoqueSalvarFichaTecnica,
    (_event, input: SalvarFichaTecnicaInput): Resultado<void> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        salvarFichaTecnica(getDatabase(), input, usuario.id);
      }),
  );

  ipcMain.handle(
    IPC.estoqueListarMovimentos,
    (_event, filtros = {}): MovimentoEstoqueRelatorio[] => listarMovimentosEstoque(getDatabase(), filtros),
  );

  ipcMain.handle(
    IPC.estoqueRelatorioBebidas,
    (_event, dataInicio?: string, dataFim?: string): RelatorioBebidaEstoque[] =>
      relatorioBebidasEstoque(getDatabase(), dataInicio, dataFim),
  );

  ipcMain.handle(IPC.logsNivelAtual, (): NivelDeLog => nivelDeLogAtual(getDatabase()));

  ipcMain.handle(
    IPC.logsDefinirNivel,
    (_event, nivel: NivelDeLog): Resultado<void> =>
      paraResultado(() => {
        const usuario = exigirUsuarioLogado();
        definirNivelDeLog(getDatabase(), nivel, usuario.id);
      }),
  );

  ipcMain.handle(IPC.logsAbrirPasta, (): Promise<Resultado<void>> => paraResultadoAsync(() => abrirPastaDeLogs()));
}
