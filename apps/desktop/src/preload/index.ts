import { contextBridge, ipcRenderer } from "electron";
import { IPC } from "@castelinho/shared/dist/ipc";
import {
  type AbrirComandaPayload,
  type AcessoOperadorInput,
  type AceitarPedidoSugeridoResultado,
  type AjustarEstoqueInput,
  type AlertasOperacionais,
  type AtualizarInsumoInput,
  type BackupInfo,
  type BairroTaxa,
  type CaixaSessao,
  type Cardapio,
  type CastelinhoApi,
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
  type NovoOperadorInput,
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

/**
 * Bridge segura entre renderer e main: contextIsolation habilitado e
 * nodeIntegration desligado (seção 4) — o renderer nunca tem acesso direto a
 * Node/Electron, só ao objeto explícito abaixo.
 */
const api: CastelinhoApi = {
  auth: {
    login: (pin: string, novoPin?: string): Promise<LoginResultado> => ipcRenderer.invoke(IPC.authLogin, { pin, novoPin }),
    logout: (): Promise<void> => ipcRenderer.invoke(IPC.authLogout),
    sessaoAtual: (): Promise<Usuario | null> => ipcRenderer.invoke(IPC.authSessaoAtual),
  },
  usuarios: {
    listar: () => ipcRenderer.invoke(IPC.usuariosListar),
    criar: (input: NovoOperadorInput) => ipcRenderer.invoke(IPC.usuariosCriar, input),
    atualizarAcesso: (input: AcessoOperadorInput) => ipcRenderer.invoke(IPC.usuariosAtualizarAcesso, input),
  },
  mesas: {
    listar: (): Promise<Mesa[]> => ipcRenderer.invoke(IPC.mesasListar),
    liberar: (mesaId: number, comandaId: number | null) => ipcRenderer.invoke(IPC.mesasLiberar, mesaId, comandaId),
  },
  cardapio: {
    buscar: (): Promise<Cardapio> => ipcRenderer.invoke(IPC.cardapioBuscar),
    atualizarPrecoSabor: (saborId: number, tamanhoId: number, precoCentavos: number): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.cardapioAtualizarPrecoSabor, saborId, tamanhoId, precoCentavos),
    atualizarPrecoProduto: (
      produtoId: number,
      tamanhoId: number,
      precoCentavos: number,
    ): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.cardapioAtualizarPrecoProduto, produtoId, tamanhoId, precoCentavos),
    atualizarPrecoBorda: (bordaId: number, precoCentavos: number): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.cardapioAtualizarPrecoBorda, bordaId, precoCentavos),
    atualizarPrecoAdicional: (adicionalId: number, precoCentavos: number): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.cardapioAtualizarPrecoAdicional, adicionalId, precoCentavos),
    excluirSabor: (saborId: number): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.cardapioExcluirSabor, saborId),
    excluirProduto: (produtoId: number): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.cardapioExcluirProduto, produtoId),
    excluirBorda: (bordaId: number): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.cardapioExcluirBorda, bordaId),
    excluirAdicional: (adicionalId: number): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.cardapioExcluirAdicional, adicionalId),
    criarCategoria: (input: NovaCategoriaInput): Promise<Resultado<number>> =>
      ipcRenderer.invoke(IPC.cardapioCriarCategoria, input),
    criarSabor: (input: NovoSaborInput): Promise<Resultado<number>> =>
      ipcRenderer.invoke(IPC.cardapioCriarSabor, input),
    criarProduto: (input: NovoProdutoInput): Promise<Resultado<number>> =>
      ipcRenderer.invoke(IPC.cardapioCriarProduto, input),
    criarBorda: (input: NovaBordaInput): Promise<Resultado<number>> =>
      ipcRenderer.invoke(IPC.cardapioCriarBorda, input),
    criarAdicional: (input: NovoAdicionalInput): Promise<Resultado<number>> =>
      ipcRenderer.invoke(IPC.cardapioCriarAdicional, input),
    criarTamanho: (input: NovoTamanhoInput): Promise<Resultado<number>> =>
      ipcRenderer.invoke(IPC.cardapioCriarTamanho, input),
    atualizarTamanho: (input: import("@castelinho/shared").AtualizarTamanhoInput): Promise<Resultado<void>> => ipcRenderer.invoke(IPC.cardapioAtualizarTamanho, input),
    editarItem: (tipo: "sabor"|"produto"|"borda"|"adicional"|"categoria", id: number, nome: string, descricao?: string): Promise<Resultado<void>> => ipcRenderer.invoke(IPC.cardapioEditarItem,tipo,id,nome,descricao),
    definirDisponibilidadeHoje: (
      tipo: "sabor" | "produto",
      id: number,
      disponivel: boolean,
    ): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.cardapioDefinirDisponibilidadeHoje, tipo, id, disponivel),
  },
  configuracoes: {
    buscarPrecificacao: (): Promise<ConfiguracoesPrecificacao> =>
      ipcRenderer.invoke(IPC.configuracoesPrecificacao),
    salvarPrecificacao: (input: ConfiguracoesPrecificacao): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.configuracoesSalvarPrecificacao, input),
    buscarPix: (): Promise<ConfiguracaoPix> => ipcRenderer.invoke(IPC.configuracoesPix),
    salvarPix: (input: ConfiguracaoPix): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.configuracoesSalvarPix, input),
    buscarServidor: () => ipcRenderer.invoke(IPC.configuracoesServidor),
    autostartStatus: (): Promise<boolean> => ipcRenderer.invoke(IPC.configuracoesAutostartStatus),
    autostartDefinir: (ativo: boolean): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.configuracoesAutostartDefinir, ativo),
  },
  comandas: {
    vincularCliente: (id, clienteId, enderecoId) => ipcRenderer.invoke(IPC.comandasVincularCliente, id, clienteId, enderecoId),
    configurar: (id, pagamento, etapa) => ipcRenderer.invoke(IPC.comandasConfigurar, id, pagamento, etapa),
    deliveryEmAndamento: () => ipcRenderer.invoke(IPC.comandasDeliveryAndamento),
    definirBebidaPromocional: (comandaId: number, escolha: "guarana" | "coca" | "sem"): Promise<Resultado<ComandaComItens>> => ipcRenderer.invoke(IPC.comandasBebidaPromocional, comandaId, escolha),
    cancelar: (comandaId: number, motivo: string): Promise<Resultado<void>> => ipcRenderer.invoke(IPC.comandasCancelar, comandaId, motivo),
    abrir: (payload: AbrirComandaPayload): Promise<Resultado<Comanda>> =>
      ipcRenderer.invoke(IPC.comandasAbrir, payload),
    listarAbertas: (): Promise<Comanda[]> => ipcRenderer.invoke(IPC.comandasListarAbertas),
    buscarAbertaPorMesa: (mesaId: number): Promise<Comanda | null> =>
      ipcRenderer.invoke(IPC.comandasBuscarAbertaPorMesa, mesaId),
    buscarComItens: (comandaId: number): Promise<ComandaComItens | null> =>
      ipcRenderer.invoke(IPC.comandasBuscarComItens, comandaId),
    adicionarItemPizza: (input: NovoItemPizzaInput): Promise<Resultado<ComandaItem>> =>
      ipcRenderer.invoke(IPC.comandasAdicionarItemPizza, input),
    adicionarItemProduto: (input: NovoItemProdutoInput): Promise<Resultado<ComandaItem>> =>
      ipcRenderer.invoke(IPC.comandasAdicionarItemProduto, input),
    cancelarItem: (itemId: number, motivo: string): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.comandasCancelarItem, itemId, motivo),
    atualizarStatusItem: (itemId: number, status: ItemStatus): Promise<Resultado<ComandaItem>> =>
      ipcRenderer.invoke(IPC.comandasAtualizarStatusItem, itemId, status),
    fechar: (input: FecharComandaInput): Promise<Resultado<FechamentoComandaResultado>> =>
      ipcRenderer.invoke(IPC.comandasFechar, input),
    verificarDuplicado: (input: VerificarPedidoDuplicadoInput): Promise<boolean> =>
      ipcRenderer.invoke(IPC.comandasVerificarDuplicado, input),
    sugerirUpsell: (comandaId: number): Promise<SugestaoUpsell | null> =>
      ipcRenderer.invoke(IPC.comandasSugerirUpsell, comandaId),
  },
  caixa: {
    buscarAberta: (): Promise<CaixaSessao | null> => ipcRenderer.invoke(IPC.caixaBuscarAberta),
    abrir: (valorAberturaCentavos: number): Promise<Resultado<CaixaSessao>> =>
      ipcRenderer.invoke(IPC.caixaAbrir, valorAberturaCentavos),
    fechar: (valorInformadoCentavos: number): Promise<Resultado<CaixaSessao>> =>
      ipcRenderer.invoke(IPC.caixaFechar, valorInformadoCentavos),
    registrarMovimento: (input: RegistrarMovimentoCaixaInput): Promise<Resultado<MovimentoCaixa>> =>
      ipcRenderer.invoke(IPC.caixaRegistrarMovimento, input),
    listarMovimentos: (): Promise<MovimentoCaixa[]> => ipcRenderer.invoke(IPC.caixaListarMovimentos),
    conferencia: () => ipcRenderer.invoke(IPC.caixaConferencia),
    valorEsperado: (): Promise<Resultado<number>> => ipcRenderer.invoke(IPC.caixaValorEsperado),
  },
  impressoras: {
    listar: (): Promise<Impressora[]> => ipcRenderer.invoke(IPC.impressorasListar),
    salvar: (input: SalvarImpressoraInput): Promise<Impressora> =>
      ipcRenderer.invoke(IPC.impressorasSalvar, input),
    escanearRede: (): Promise<ImpressoraEncontrada[]> =>
      ipcRenderer.invoke(IPC.impressorasEscanearRede),
    listarPortasSeriais: (): Promise<PortaSerialEncontrada[]> =>
      ipcRenderer.invoke(IPC.impressorasListarPortasSeriais),
    listarWindows: (): Promise<import("@castelinho/shared").ImpressoraWindows[]> => ipcRenderer.invoke(IPC.impressorasListarWindows),
    testar: (destino: import("@castelinho/shared").DestinoImpressora): Promise<Resultado<ImprimirResultado>> => ipcRenderer.invoke(IPC.impressorasTestar,destino),
  },
  impressao: {
    imprimirCozinha: (comandaId: number, dados?: DadosEntregaInput): Promise<Resultado<ImprimirResultado>> =>
      ipcRenderer.invoke(IPC.impressaoImprimirCozinha, comandaId, dados),
    salvarDadosNota: (comandaId: number, dados: DadosEntregaInput) => ipcRenderer.invoke(IPC.impressaoSalvarDadosNota, comandaId, dados),
    imprimirConta: (comandaId: number): Promise<Resultado<ImprimirResultado>> =>
      ipcRenderer.invoke(IPC.impressaoImprimirConta, comandaId),
    imprimirEntregador: (
      comandaId: number,
      dados: DadosEntregaInput,
    ): Promise<Resultado<ImprimirResultado>> =>
      ipcRenderer.invoke(IPC.impressaoImprimirEntregador, comandaId, dados),
    imprimirFichaMesa: (mesaId: number): Promise<Resultado<ImprimirResultado>> =>
      ipcRenderer.invoke(IPC.impressaoImprimirFichaMesa, mesaId),
    urlFichaMesa: (mesaId: number): Promise<Resultado<string>> =>
      ipcRenderer.invoke(IPC.impressaoUrlFichaMesa, mesaId),
    listarFila: (): Promise<FilaImpressaoJob[]> => ipcRenderer.invoke(IPC.impressaoListarFila),
    reimprimir: (jobId: number): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.impressaoReimprimir, jobId),
  },
  backup: {
    criarAgora: (): Promise<Resultado<void>> => ipcRenderer.invoke(IPC.backupCriarAgora),
    listar: (): Promise<BackupInfo[]> => ipcRenderer.invoke(IPC.backupListar),
    abrirPasta: (): Promise<Resultado<void>> => ipcRenderer.invoke(IPC.backupAbrirPasta),
    restaurar: (nomeArquivo: string): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.backupRestaurar, nomeArquivo),
    buscarPastaSecundaria: (): Promise<string | null> => ipcRenderer.invoke(IPC.backupBuscarPastaSecundaria),
    escolherPastaSecundaria: (): Promise<Resultado<string | null>> =>
      ipcRenderer.invoke(IPC.backupEscolherPastaSecundaria),
  },
  clientes: {
    buscarPorId: (id: number): Promise<Cliente | null> => ipcRenderer.invoke(IPC.clientesBuscarPorId, id),
    buscarPorTelefone: (telefone: string): Promise<Cliente | null> =>
      ipcRenderer.invoke(IPC.clientesBuscarPorTelefone, telefone),
    buscar: (termo?: string): Promise<Cliente[]> => ipcRenderer.invoke(IPC.clientesBuscar, termo),
    criar: (input: NovoClienteInput): Promise<Resultado<Cliente>> => ipcRenderer.invoke(IPC.clientesCriar, input),
    atualizar: (id: number, input: NovoClienteInput): Promise<Resultado<Cliente>> =>
      ipcRenderer.invoke(IPC.clientesAtualizar, id, input),
    listarEnderecos: (clienteId: number): Promise<Endereco[]> =>
      ipcRenderer.invoke(IPC.clientesListarEnderecos, clienteId),
    criarEndereco: (input: NovoEnderecoInput): Promise<Resultado<Endereco>> =>
      ipcRenderer.invoke(IPC.clientesCriarEndereco, input),
    excluir: (id: number): Promise<Resultado<void>> => ipcRenderer.invoke(IPC.clientesExcluir, id),
    buscarPedidoDeSempre: (clienteId: number): Promise<PedidoDeSempre | null> =>
      ipcRenderer.invoke(IPC.clientesBuscarPedidoDeSempre, clienteId),
  },
  bairros: {
    listar: (): Promise<BairroTaxa[]> => ipcRenderer.invoke(IPC.bairrosListar),
    salvar: (input: SalvarBairroTaxaInput): Promise<Resultado<BairroTaxa>> =>
      ipcRenderer.invoke(IPC.bairrosSalvar, input),
    definirAtivo: (id: number, ativo: boolean): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.bairrosDefinirAtivo, id, ativo),
  },
  diagnostico: {
    buscarRede: (): Promise<DiagnosticoRede> => ipcRenderer.invoke(IPC.diagnosticoBuscarRede),
    atualizarIpFicha: (): Promise<Resultado<string>> => ipcRenderer.invoke(IPC.diagnosticoAtualizarIpFicha),
  },
  pedidosSugeridos: {
    listarPendentes: (): Promise<PedidoSugerido[]> => ipcRenderer.invoke(IPC.pedidosSugeridosListarPendentes),
    aceitar: (pedidoId: number): Promise<Resultado<AceitarPedidoSugeridoResultado>> =>
      ipcRenderer.invoke(IPC.pedidosSugeridosAceitar, pedidoId),
    recusar: (pedidoId: number): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.pedidosSugeridosRecusar, pedidoId),
  },
  alertas: {
    buscarOperacionais: (): Promise<AlertasOperacionais> =>
      ipcRenderer.invoke(IPC.alertasOperacionaisBuscar),
  },
  entregas: {
    listarFila: (): Promise<EntregaRoteirizada[]> => ipcRenderer.invoke(IPC.entregasListarFila),
  },
  combos: {
    sugerir: (): Promise<SugestaoCombo[]> => ipcRenderer.invoke(IPC.combosSugerir),
  },
  previsaoDemanda: {
    buscar: (): Promise<PrevisaoSaborDemanda[]> => ipcRenderer.invoke(IPC.previsaoDemandaBuscar),
  },
  emailRelatorios: {
    buscar: () => ipcRenderer.invoke(IPC.emailRelatoriosBuscar),
    salvar: (input) => ipcRenderer.invoke(IPC.emailRelatoriosSalvar, input),
    testar: () => ipcRenderer.invoke(IPC.emailRelatoriosTestar),
  },
  relatorios: {
    diario: (dataIso) => ipcRenderer.invoke(IPC.relatoriosDiario, dataIso),
    salvarDiarioPdf: (dataIso) => ipcRenderer.invoke(IPC.relatoriosDiarioPdf, dataIso),
    enviarDiarioEmail: (dataIso) => ipcRenderer.invoke(IPC.relatoriosDiarioEmail, dataIso),
    emailDestino: () => ipcRenderer.invoke(IPC.relatoriosEmailDestino),
    historicoPrecos: (): Promise<HistoricoPreco[]> => ipcRenderer.invoke(IPC.relatoriosHistoricoPrecos),
    fechamentoDoDia: (dataIso?: string): Promise<FechamentoDoDia> =>
      ipcRenderer.invoke(IPC.relatoriosFechamentoDoDia, dataIso),
    rankingSabores: (): Promise<RankingSabor[]> => ipcRenderer.invoke(IPC.relatoriosRankingSabores),
    curvaAbcProdutos: (): Promise<ProdutoAbc[]> => ipcRenderer.invoke(IPC.relatoriosCurvaAbcProdutos),
    mapaDeCalor: (): Promise<CelulaMapaCalor[]> => ipcRenderer.invoke(IPC.relatoriosMapaDeCalor),
    tempoPreparo: (): Promise<EstatisticaPreparo[]> => ipcRenderer.invoke(IPC.relatoriosTempoPreparo),
    cancelamentosEDescontos: (): Promise<RelatorioOperador[]> =>
      ipcRenderer.invoke(IPC.relatoriosCancelamentosDescontos),
    resumoFinanceiro: (dataInicio: string, dataFim: string): Promise<ResumoFinanceiro> =>
      ipcRenderer.invoke(IPC.relatoriosResumoFinanceiro, dataInicio, dataFim),
    listarLancamentosFuncionarios: (dataInicio: string, dataFim: string): Promise<LancamentoFuncionario[]> =>
      ipcRenderer.invoke(IPC.relatoriosFuncionariosListar, dataInicio, dataFim),
    registrarLancamentoFuncionario: (
      input: NovoLancamentoFuncionarioInput,
    ): Promise<Resultado<LancamentoFuncionario>> => ipcRenderer.invoke(IPC.relatoriosFuncionariosRegistrar, input),
    excluirLancamentoFuncionario: (id: number): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.relatoriosFuncionariosExcluir, id),
    imprimirFechamentoDoDia: (dataIso: string): Promise<Resultado<ImprimirResultado>> =>
      ipcRenderer.invoke(IPC.relatoriosImprimirFechamentoDoDia, dataIso),
    exportarCsv: (nomeSugerido: string, conteudo: string): Promise<Resultado<boolean>> =>
      ipcRenderer.invoke(IPC.relatoriosExportarCsv, nomeSugerido, conteudo),
    exportarPdf: (nomeSugerido: string): Promise<Resultado<boolean>> =>
      ipcRenderer.invoke(IPC.relatoriosExportarPdf, nomeSugerido),
  },
  estoque: {
    listarInsumos: (): Promise<StatusInsumo[]> => ipcRenderer.invoke(IPC.estoqueListarInsumos),
    criarInsumo: (input: NovoInsumoInput): Promise<Resultado<number>> =>
      ipcRenderer.invoke(IPC.estoqueCriarInsumo, input),
    atualizarInsumo: (id: number, input: AtualizarInsumoInput): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.estoqueAtualizarInsumo, id, input),
    excluirInsumo: (id: number): Promise<Resultado<void>> => ipcRenderer.invoke(IPC.estoqueExcluirInsumo, id),
    ajustar: (input: AjustarEstoqueInput): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.estoqueAjustar, input),
    buscarFichaTecnica: (entidadeTipo: EntidadeFichaTecnica, entidadeId: number): Promise<ItemFichaTecnica[]> =>
      ipcRenderer.invoke(IPC.estoqueBuscarFichaTecnica, entidadeTipo, entidadeId),
    salvarFichaTecnica: (input: SalvarFichaTecnicaInput): Promise<Resultado<void>> =>
      ipcRenderer.invoke(IPC.estoqueSalvarFichaTecnica, input),
    listarMovimentos: (filtros = {}): Promise<MovimentoEstoqueRelatorio[]> =>
      ipcRenderer.invoke(IPC.estoqueListarMovimentos, filtros),
    relatorioBebidas: (dataInicio?: string, dataFim?: string): Promise<RelatorioBebidaEstoque[]> =>
      ipcRenderer.invoke(IPC.estoqueRelatorioBebidas, dataInicio, dataFim),
  },
  logs: {
    nivelAtual: (): Promise<NivelDeLog> => ipcRenderer.invoke(IPC.logsNivelAtual),
    definirNivel: (nivel: NivelDeLog): Promise<Resultado<void>> => ipcRenderer.invoke(IPC.logsDefinirNivel, nivel),
    abrirPasta: (): Promise<Resultado<void>> => ipcRenderer.invoke(IPC.logsAbrirPasta),
  },
};

contextBridge.exposeInMainWorld("castelinho", api);
