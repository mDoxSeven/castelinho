import { calcularResumoVendasCaixa, calcularValorEsperadoCaixa as valorEsperadoConferencia } from "@castelinho/db";
import { vincularClienteDelivery } from "@castelinho/db";
import { configurarPedido, listarDeliveryEmAndamento } from "@castelinho/db";
import { ipcMain as electronIpc, type IpcMainInvokeEvent } from "electron";
import { atualizarTamanho, editarItemCardapio } from "@castelinho/db";
import { listarImpressorasWindows } from "./impressoraWindows";
import { imprimirTeste } from "./printing";
import {
  IPC,
  loginInputSchema,
  acessoOperadorSchema,
  novoOperadorSchema,
  pinDeDemonstracao,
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
  relatorioDiario,
  abrirCaixa,
  abrirComanda,
  liberarMesa,
  aceitarPedidoSugerido,
  adicionarItemPizza,
  adicionarItemProduto,
  ajustarEstoque,
  alterarPinUsuario,
  buscarUsuarioPorId,
  criarUsuario,
  definirUsuarioAtivo,
  listarUsuarios,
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
  cancelarComanda,
  definirBebidaPromocional,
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
import { buscarEmailRelatorios, salvarEmailRelatorios, testarEmailRelatorios, enviarRelatorioDiario } from "./emailRelatorios";
import { gerarRelatorioDiarioPdf } from "./relatorioDiarioPdf";
import { autostartAtivo, definirAutostart } from "./autostart";
import { getDatabase } from "./db";
import { abrirPastaDeLogs, definirNivelDeLog, nivelDeLogAtual } from "./logger";
import { getUsuarioAtual, setUsuarioAtual } from "./session";
import {
  confirmarDadosEntrega,
  imprimirConta,
  imprimirCozinha,
  imprimirEntregador,
  imprimirFechamentoDoDia,
  imprimirFichaMesa,
  imprimirRecibo,
  receberPagamento,
  imprimirRelatorioCaixa,
  obterOuFixarIpFicha,
  urlFichaMesa,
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
import { broadcastRealtime, clientesConectadosRealtime, tokenRealtimeDesktop } from "./realtime";
import { mdnsAtivo } from "./mdns";
import { rendererPermitido } from "./rendererAccess";
import { revogarSessoesEquipe } from "./garcomSessions";

function permiteOperacaoDesktop(perfil: Usuario["perfil"], canal: string): boolean {
  if (perfil === "administrador") return true;
  if (canal.startsWith("backup:") || canal.startsWith("logs:") || canal.startsWith("usuarios:") ||
      canal === IPC.configuracoesAutostartDefinir || canal === IPC.configuracoesAutostartStatus) return false;
  if (perfil === "gerente") return true;
  if (perfil !== "caixa") return false;
  const canaisRelatorio: readonly string[] = [IPC.relatoriosDiario, IPC.relatoriosDiarioPdf, IPC.relatoriosDiarioEmail,
    IPC.relatoriosEmailDestino, IPC.relatoriosImprimirFechamentoDoDia];
  if (canaisRelatorio.includes(canal)) return true;
  if (canal === IPC.cardapioBuscar || canal === IPC.configuracoesPrecificacao ||
      canal === IPC.configuracoesServidor || canal === IPC.bairrosListar) return true;
  return /^(mesas|comandas|caixa|impressao|clientes|pedidos-sugeridos|alertas-operacionais|entregas|combos):/.test(canal);
}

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
  const ipcMain = {
    handle<Args extends unknown[], Retorno>(
      canal: string,
      handler: (event: IpcMainInvokeEvent, ...args: Args) => Retorno,
    ): void {
      electronIpc.handle(canal, (event, ...args) => {
        const frame = event.senderFrame;
        if (!frame || frame.parent !== null || !rendererPermitido(frame.url)) {
          throw new Error("Origem do terminal inválida.");
        }
        if (!canal.startsWith("auth:")) {
          const usuario = exigirUsuarioLogado();
          if (!permiteOperacaoDesktop(usuario.perfil, canal)) throw new Error("Operação restrita à gerência.");
        }
        return handler(event, ...(args as Args));
      });
    },
  };
  let falhasLogin = 0;
  let bloqueadoAte = 0;
  ipcMain.handle(IPC.authLogin, (_event, payload): LoginResultado => {
    if (Date.now() < bloqueadoAte) return { ok: false, mensagem: "Aguarde um minuto para tentar novamente." };
    const parsed = loginInputSchema.safeParse(payload);
    if (!parsed.success) {
      return { ok: false, mensagem: "PIN inválido. Use de 4 a 6 dígitos." };
    }

    const db = getDatabase();
    const usuario = autenticarPorPin(db, parsed.data.pin);
    if (!usuario) {
      if (++falhasLogin >= 5) {
        falhasLogin = 0;
        bloqueadoAte = Date.now() + 60_000;
      }
      return { ok: false, mensagem: "PIN incorreto. Tente novamente." };
    }
    falhasLogin = 0;
    if (pinDeDemonstracao(parsed.data.pin) && !parsed.data.novoPin) {
      return { ok: false, precisaTrocarPin: true };
    }
    if (parsed.data.novoPin) {
      try {
        alterarPinUsuario(db, usuario, parsed.data.novoPin);
        revogarSessoesEquipe(usuario.id);
      } catch (erro) {
        return { ok: false, precisaTrocarPin: true, mensagem: (erro as Error).message };
      }
    }
    if (!["administrador", "gerente", "caixa"].includes(usuario.perfil)) {
      return { ok: false, mensagem: "Use o terminal web do seu setor com seu PIN pessoal." };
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

  ipcMain.handle(IPC.usuariosListar, () => paraResultado(() => listarUsuarios(getDatabase())));
  ipcMain.handle(IPC.usuariosCriar, (_event, input: unknown) => paraResultado(() => {
    const dados = novoOperadorSchema.safeParse(input);
    if (!dados.success) throw new Error("Informe nome, perfil e PIN de seis dígitos.");
    criarUsuario(getDatabase(), dados.data, exigirUsuarioLogado().id);
  }));
  ipcMain.handle(IPC.usuariosAtualizarAcesso, (_event, input: unknown) => paraResultado(() => {
    const dados = acessoOperadorSchema.safeParse(input);
    if (!dados.success) throw new Error("Confira os dados de acesso.");
    const administrador = exigirUsuarioLogado();
    const alteracao = dados.data;
    const db = getDatabase();
    const operador = buscarUsuarioPorId(db, alteracao.id);
    if (!operador || operador.deletedAt) throw new Error("Operador não encontrado.");
    if (operador.id === administrador.id) throw new Error("Altere seu PIN na tela de entrada.");
    db.transaction(() => {
      if (alteracao.acao === "ativo") definirUsuarioAtivo(db, operador.id, alteracao.ativo);
      else alterarPinUsuario(db, operador, alteracao.pin);
      registrarAuditoria(db, {
        usuarioId: administrador.id, acao: "alterar_acesso_usuario", entidade: "usuario", entidadeId: operador.id,
        detalhes: alteracao.acao === "ativo" ? { ativo: alteracao.ativo } : { pinAlterado: true },
      });
    })();
    revogarSessoesEquipe(operador.id);
  }));

  ipcMain.handle(IPC.mesasListar, (): Mesa[] => listarMesas(getDatabase()));
  ipcMain.handle(IPC.mesasLiberar, (_event, mesaId: number, comandaId: number | null) => paraResultado(() => {
    const usuario=exigirUsuarioLogado();
    const resultado=liberarMesa(getDatabase(),mesaId,usuario.id,comandaId);
    broadcastRealtime('mesa.liberada',{mesaId});
    return resultado;
  }));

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

  ipcMain.handle(IPC.cardapioAtualizarTamanho, (_event, input: import("@castelinho/shared").AtualizarTamanhoInput): Resultado<void> =>
    paraResultado(() => atualizarTamanho(getDatabase(),input,exigirUsuarioLogado().id)));
  ipcMain.handle(IPC.cardapioEditarItem, (_event,tipo:string,id:number,nome:string,descricao?:string): Resultado<void> =>
    paraResultado(() => editarItemCardapio(getDatabase(),tipo,id,nome,descricao,exigirUsuarioLogado().id)));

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

  ipcMain.handle(IPC.configuracoesServidor, () => ({
    porta: Number(lerConfiguracaoOuPadrao(getDatabase(), "server.port", "8420")),
    tokenRealtime: tokenRealtimeDesktop,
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

  ipcMain.handle(IPC.comandasVincularCliente, (_event, id: number, clienteId: number, enderecoId: number) => paraResultado(() => {
    const usuario = exigirUsuarioLogado();
    const pedido = vincularClienteDelivery(getDatabase(),id,clienteId,enderecoId,usuario.id);
    broadcastRealtime("item.status_mudou",{comandaId:id});
    return pedido;
  }));
  ipcMain.handle(IPC.caixaConferencia, () => paraResultado(() => {
    exigirUsuarioLogado();
    const db = getDatabase();
    return db.transaction(() => {
      const sessao = buscarCaixaAberta(db);
      if (!sessao) throw new Error("Abra o caixa para conferir.");
      const resumo = calcularResumoVendasCaixa(db,sessao.id);
      return {
        valorEsperadoCentavos: valorEsperadoConferencia(db,sessao.id),
        totalConfirmadoCentavos: resumo.totalVendidoCentavos,
        totalPorForma: resumo.totalPorForma,
        totalRecebidoDinheiroCentavos: resumo.totalPorForma.filter(p => p.forma === "dinheiro").reduce((soma,p) => soma+p.totalCentavos,0),
      };
    })();
  }));
  ipcMain.handle(IPC.comandasConfigurar, (_event, id: number, pagamento: import("@castelinho/shared").FormaPagamento | null, etapa: import("@castelinho/shared").EtapaEntrega) => paraResultado(() => {
    const usuario = exigirUsuarioLogado();
    const pedido = configurarPedido(getDatabase(), id, pagamento, etapa, usuario.id);
    broadcastRealtime("item.status_mudou", { comandaId: id });
    return pedido;
  }));
  ipcMain.handle(IPC.comandasDeliveryAndamento, () => {
    exigirUsuarioLogado();
    return listarDeliveryEmAndamento(getDatabase());
  });

  ipcMain.handle(IPC.comandasBebidaPromocional, (_event, comandaId: number, escolha: "guarana" | "coca" | "sem"): Resultado<ComandaComItens> => paraResultado(() => {
    const usuario = exigirUsuarioLogado();
    const comanda = definirBebidaPromocional(getDatabase(), comandaId, escolha, usuario.id);
    broadcastRealtime("item.status_mudou", { comandaId });
    return comanda;
  }));

  ipcMain.handle(IPC.comandasCancelar, (_event, comandaId: number, motivo: string): Resultado<void> => paraResultado(() => {
    const usuario = exigirUsuarioLogado();
    cancelarComanda(getDatabase(), comandaId, motivo, usuario.id);
    broadcastRealtime("comanda.fechada", { comandaId });
  }));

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
        const resultado = await receberPagamento(getDatabase(), input, usuario.id, (comandaId) => broadcastRealtime("comanda.fechada", { comandaId }));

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
  ipcMain.handle(IPC.impressorasListarWindows, (): Promise<import("@castelinho/shared").ImpressoraWindows[]> => listarImpressorasWindows());
  ipcMain.handle(IPC.impressorasTestar, (_event,destino:import("@castelinho/shared").DestinoImpressora):Promise<Resultado<ImprimirResultado>> =>
    paraResultadoAsync(() => imprimirTeste(getDatabase(),destino)));

  ipcMain.handle(
    IPC.impressaoImprimirCozinha,
    (_event, comandaId: number, dados?: import("@castelinho/shared").DadosEntregaInput): Promise<Resultado<ImprimirResultado>> =>
      paraResultadoAsync(() => {
        exigirUsuarioLogado();
        return imprimirCozinha(getDatabase(), comandaId, dados);
      }),
  );

  ipcMain.handle(IPC.impressaoSalvarDadosNota, (_event, comandaId: number, dados: DadosEntregaInput) => paraResultado(() => {
    exigirUsuarioLogado();
    return confirmarDadosEntrega(getDatabase(), comandaId, dados);
  }));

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
  ipcMain.handle(IPC.impressaoUrlFichaMesa, (_event, mesaId: number): Resultado<string> =>
    paraResultado(() => urlFichaMesa(getDatabase(), mesaId)));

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

  ipcMain.handle(IPC.emailRelatoriosBuscar, () => buscarEmailRelatorios(getDatabase()));
  ipcMain.handle(IPC.emailRelatoriosSalvar, (_event, input: unknown) => paraResultado(() => {
    salvarEmailRelatorios(getDatabase(), input, exigirUsuarioLogado().id);
  }));
  ipcMain.handle(IPC.emailRelatoriosTestar, () => paraResultadoAsync(() => testarEmailRelatorios(getDatabase())));
  ipcMain.handle(IPC.relatoriosDiario, (_event, dataIso: string) =>
    paraResultado(() => relatorioDiario(getDatabase(), dataIso)));
  ipcMain.handle(IPC.relatoriosEmailDestino, () => buscarEmailRelatorios(getDatabase()).destinatario);
  ipcMain.handle(IPC.relatoriosDiarioPdf, (_event, dataIso: string) => paraResultadoAsync(async () => {
    const relatorio = relatorioDiario(getDatabase(), dataIso);
    const pdf = await gerarRelatorioDiarioPdf(relatorio);
    return salvarArquivoComDialogo(`Castelinho-Relatorio-${dataIso}.pdf`, pdf);
  }));
  ipcMain.handle(IPC.relatoriosDiarioEmail, (_event, dataIso: string) => paraResultadoAsync(async () => {
    const relatorio = relatorioDiario(getDatabase(), dataIso);
    return enviarRelatorioDiario(getDatabase(), relatorio, exigirUsuarioLogado().id);
  }));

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
    (_event, filtros: Parameters<typeof listarMovimentosEstoque>[1] = {}): MovimentoEstoqueRelatorio[] =>
      listarMovimentosEstoque(getDatabase(), filtros),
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
