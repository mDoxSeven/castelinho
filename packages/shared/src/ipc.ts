import type {
  AceitarPedidoSugeridoResultado,
  AjustarEstoqueInput,
  AlertasOperacionais,
  AtualizarInsumoInput,
  BackupInfo,
  BairroTaxa,
  CaixaSessao,
  Cardapio,
  CelulaMapaCalor,
  Cliente,
  Comanda,
  ComandaComItens,
  ComandaItem,
  ComandaTipo,
  ConfiguracaoPix,
  ConfiguracoesPrecificacao,
  DadosEntregaInput,
  DiagnosticoRede,
  Endereco,
  EntidadeFichaTecnica,
  EntregaRoteirizada,
  EstatisticaPreparo,
  FechamentoComandaResultado,
  FechamentoDoDia,
  FecharComandaInput,
  FilaImpressaoJob,
  HistoricoPreco,
  Impressora,
  ImpressoraEncontrada,
  ItemFichaTecnica,
  LancamentoFuncionario,
  ItemStatus,
  Mesa,
  MovimentoCaixa,
  NovaBordaInput,
  NovaCategoriaInput,
  NovoAdicionalInput,
  NovoClienteInput,
  NovoEnderecoInput,
  NovoInsumoInput,
  NovoLancamentoFuncionarioInput,
  NovoItemPizzaInput,
  NovoItemProdutoInput,
  NovoProdutoInput,
  NovoSaborInput,
  NovoTamanhoInput,
  NivelDeLog,
  PedidoDeSempre,
  PedidoSugerido,
  PortaSerialEncontrada,
  PrevisaoSaborDemanda,
  ProdutoAbc,
  RankingSabor,
  RegistrarMovimentoCaixaInput,
  RelatorioOperador,
  RelatorioBebidaEstoque,
  ResumoFinanceiro,
  SalvarBairroTaxaInput,
  SalvarFichaTecnicaInput,
  SalvarImpressoraInput,
  StatusInsumo,
  MovimentoEstoqueRelatorio,
  SugestaoCombo,
  SugestaoUpsell,
  Usuario,
  VerificarPedidoDuplicadoInput,
} from "./types";

import type { AcessoOperadorInput, NovoOperadorInput } from "./schemas";

/** Nomes de canal IPC compartilhados entre main, preload e renderer. */
export const IPC = {
  authLogin: "auth:login",
  authLogout: "auth:logout",
  authSessaoAtual: "auth:sessao-atual",
  usuariosListar: "usuarios:listar",
  usuariosCriar: "usuarios:criar",
  usuariosAtualizarAcesso: "usuarios:atualizar-acesso",
  mesasListar: "mesas:listar",
  mesasLiberar: "mesas:liberar",
  cardapioBuscar: "cardapio:buscar",
  cardapioAtualizarPrecoSabor: "cardapio:atualizar-preco-sabor",
  cardapioAtualizarPrecoProduto: "cardapio:atualizar-preco-produto",
  cardapioAtualizarPrecoBorda: "cardapio:atualizar-preco-borda",
  cardapioAtualizarPrecoAdicional: "cardapio:atualizar-preco-adicional",
  cardapioExcluirSabor: "cardapio:excluir-sabor",
  cardapioExcluirProduto: "cardapio:excluir-produto",
  cardapioExcluirBorda: "cardapio:excluir-borda",
  cardapioExcluirAdicional: "cardapio:excluir-adicional",
  cardapioCriarCategoria: "cardapio:criar-categoria",
  cardapioCriarSabor: "cardapio:criar-sabor",
  cardapioCriarProduto: "cardapio:criar-produto",
  cardapioCriarBorda: "cardapio:criar-borda",
  cardapioCriarAdicional: "cardapio:criar-adicional",
  cardapioCriarTamanho: "cardapio:criar-tamanho",
  cardapioAtualizarTamanho: "cardapio:atualizar-tamanho",
  cardapioEditarItem: "cardapio:editar-item",
  cardapioDefinirDisponibilidadeHoje: "cardapio:definir-disponibilidade-hoje",
  configuracoesPrecificacao: "configuracoes:precificacao",
  configuracoesSalvarPrecificacao: "configuracoes:salvar-precificacao",
  configuracoesAutostartStatus: "configuracoes:autostart-status",
  configuracoesAutostartDefinir: "configuracoes:autostart-definir",
  comandasAbrir: "comandas:abrir",
  comandasListarAbertas: "comandas:listar-abertas",
  comandasBuscarAbertaPorMesa: "comandas:buscar-aberta-por-mesa",
  comandasBuscarComItens: "comandas:buscar-com-itens",
  comandasAdicionarItemPizza: "comandas:adicionar-item-pizza",
  comandasAdicionarItemProduto: "comandas:adicionar-item-produto",
  comandasCancelarItem: "comandas:cancelar-item",
  comandasCancelar: "comandas:cancelar",
  comandasVincularCliente: "comandas:vincular-cliente",
  comandasConfigurar: "comandas:configurar",
  comandasDeliveryAndamento: "comandas:delivery-andamento",
  comandasBebidaPromocional: "comandas:bebida-promocional",
  comandasAtualizarStatusItem: "comandas:atualizar-status-item",
  comandasFechar: "comandas:fechar",
  comandasVerificarDuplicado: "comandas:verificar-duplicado",
  comandasSugerirUpsell: "comandas:sugerir-upsell",
  configuracoesPix: "configuracoes:pix",
  configuracoesSalvarPix: "configuracoes:salvar-pix",
  configuracoesServidor: "configuracoes:servidor",
  caixaBuscarAberta: "caixa:buscar-aberta",
  caixaAbrir: "caixa:abrir",
  caixaFechar: "caixa:fechar",
  caixaRegistrarMovimento: "caixa:registrar-movimento",
  caixaListarMovimentos: "caixa:listar-movimentos",
  caixaConferencia: "caixa:conferencia",
  caixaValorEsperado: "caixa:valor-esperado",
  impressorasListar: "impressoras:listar",
  impressorasSalvar: "impressoras:salvar",
  impressorasEscanearRede: "impressoras:escanear-rede",
  impressorasListarPortasSeriais: "impressoras:listar-portas-seriais",
  impressorasListarWindows: "impressoras:listar-windows",
  impressorasTestar: "impressoras:testar",
  diagnosticoBuscarRede: "diagnostico:buscar-rede",
  impressaoImprimirCozinha: "impressao:imprimir-cozinha",
  impressaoSalvarDadosNota: "impressao:salvar-dados-nota",
  impressaoImprimirConta: "impressao:imprimir-conta",
  impressaoImprimirEntregador: "impressao:imprimir-entregador",
  impressaoImprimirFichaMesa: "impressao:imprimir-ficha-mesa",
  impressaoUrlFichaMesa: "impressao:url-ficha-mesa",
  impressaoListarFila: "impressao:listar-fila",
  impressaoReimprimir: "impressao:reimprimir",
  backupCriarAgora: "backup:criar-agora",
  backupListar: "backup:listar",
  backupAbrirPasta: "backup:abrir-pasta",
  backupRestaurar: "backup:restaurar",
  backupBuscarPastaSecundaria: "backup:buscar-pasta-secundaria",
  backupEscolherPastaSecundaria: "backup:escolher-pasta-secundaria",
  clientesBuscarPorTelefone: "clientes:buscar-por-telefone",
  clientesBuscarPorId: "clientes:buscar-por-id",
  clientesBuscar: "clientes:buscar",
  clientesCriar: "clientes:criar",
  clientesAtualizar: "clientes:atualizar",
  clientesListarEnderecos: "clientes:listar-enderecos",
  clientesCriarEndereco: "clientes:criar-endereco",
  clientesExcluir: "clientes:excluir",
  clientesBuscarPedidoDeSempre: "clientes:buscar-pedido-de-sempre",
  bairrosListar: "bairros:listar",
  bairrosSalvar: "bairros:salvar",
  bairrosDefinirAtivo: "bairros:definir-ativo",
  pedidosSugeridosListarPendentes: "pedidos-sugeridos:listar-pendentes",
  pedidosSugeridosAceitar: "pedidos-sugeridos:aceitar",
  pedidosSugeridosRecusar: "pedidos-sugeridos:recusar",
  diagnosticoAtualizarIpFicha: "diagnostico:atualizar-ip-ficha",
  alertasOperacionaisBuscar: "alertas-operacionais:buscar",
  entregasListarFila: "entregas:listar-fila",
  combosSugerir: "combos:sugerir",
  previsaoDemandaBuscar: "previsao-demanda:buscar",
  relatoriosDiario: "relatorios:diario",
  relatoriosDiarioPdf: "relatorios:diario-pdf",
  relatoriosDiarioEmail: "relatorios:diario-email",
  relatoriosEmailDestino: "relatorios:email-destino",
  emailRelatoriosBuscar: "email-relatorios:buscar",
  emailRelatoriosSalvar: "email-relatorios:salvar",
  emailRelatoriosTestar: "email-relatorios:testar",
  relatoriosHistoricoPrecos: "relatorios:historico-precos",
  relatoriosFechamentoDoDia: "relatorios:fechamento-do-dia",
  relatoriosRankingSabores: "relatorios:ranking-sabores",
  relatoriosCurvaAbcProdutos: "relatorios:curva-abc-produtos",
  relatoriosMapaDeCalor: "relatorios:mapa-de-calor",
  relatoriosTempoPreparo: "relatorios:tempo-preparo",
  relatoriosCancelamentosDescontos: "relatorios:cancelamentos-descontos",
  relatoriosResumoFinanceiro: "relatorios:resumo-financeiro",
  relatoriosFuncionariosListar: "relatorios:funcionarios-listar",
  relatoriosFuncionariosRegistrar: "relatorios:funcionarios-registrar",
  relatoriosFuncionariosExcluir: "relatorios:funcionarios-excluir",
  relatoriosImprimirFechamentoDoDia: "relatorios:imprimir-fechamento-do-dia",
  relatoriosExportarCsv: "relatorios:exportar-csv",
  relatoriosExportarPdf: "relatorios:exportar-pdf",
  estoqueListarInsumos: "estoque:listar-insumos",
  estoqueCriarInsumo: "estoque:criar-insumo",
  estoqueAtualizarInsumo: "estoque:atualizar-insumo",
  estoqueExcluirInsumo: "estoque:excluir-insumo",
  estoqueAjustar: "estoque:ajustar",
  estoqueBuscarFichaTecnica: "estoque:buscar-ficha-tecnica",
  estoqueSalvarFichaTecnica: "estoque:salvar-ficha-tecnica",
  estoqueListarMovimentos: "estoque:listar-movimentos",
  estoqueRelatorioBebidas: "estoque:relatorio-bebidas",
  logsNivelAtual: "logs:nivel-atual",
  logsDefinirNivel: "logs:definir-nivel",
  logsAbrirPasta: "logs:abrir-pasta",
} as const;

export interface LoginResultado {
  ok: boolean;
  usuario?: Usuario;
  mensagem?: string;
  precisaTrocarPin?: boolean;
}

/**
 * Contrato padrão de retorno do main process para operações que podem
 * falhar por regra de negócio (ex.: sabor sem preço, item já entregue).
 * Nunca lançamos erro cru pro renderer (seção 9) — sempre uma mensagem em
 * português que a tela pode mostrar direto pro operador.
 */
export type Resultado<T> = { ok: true; dado: T } | { ok: false; mensagem: string };

export interface AbrirComandaPayload {
  tipo: ComandaTipo;
  mesaId?: number;
  clienteId?: number;
  enderecoId?: number;
  observacoes?: string;
}

export interface ImprimirResultado {
  impresso: boolean;
  mensagem?: string;
}

export interface CastelinhoApi {
  auth: {
    login: (pin: string, novoPin?: string) => Promise<LoginResultado>;
    logout: () => Promise<void>;
    sessaoAtual: () => Promise<Usuario | null>;
  };
  usuarios: {
    listar: () => Promise<Resultado<Usuario[]>>;
    criar: (input: NovoOperadorInput) => Promise<Resultado<void>>;
    atualizarAcesso: (input: AcessoOperadorInput) => Promise<Resultado<void>>;
  };
  mesas: {
    listar: () => Promise<Mesa[]>;
    liberar: (mesaId: number, comandaId: number | null) => Promise<Resultado<{mesa: Mesa; comandaBalcaoId: number | null}>>;
  };
  cardapio: {
    buscar: () => Promise<Cardapio>;
    atualizarPrecoSabor: (saborId: number, tamanhoId: number, precoCentavos: number) => Promise<Resultado<void>>;
    atualizarPrecoProduto: (
      produtoId: number,
      tamanhoId: number,
      precoCentavos: number,
    ) => Promise<Resultado<void>>;
    atualizarPrecoBorda: (bordaId: number, precoCentavos: number) => Promise<Resultado<void>>;
    atualizarPrecoAdicional: (adicionalId: number, precoCentavos: number) => Promise<Resultado<void>>;
    /** Exclusão lógica (seção 8) — some do cardápio, mas comandas antigas continuam mostrando o nome certo. */
    excluirSabor: (saborId: number) => Promise<Resultado<void>>;
    excluirProduto: (produtoId: number) => Promise<Resultado<void>>;
    excluirBorda: (bordaId: number) => Promise<Resultado<void>>;
    excluirAdicional: (adicionalId: number) => Promise<Resultado<void>>;
    /** Cadastro (seção 5.7) — cria só a linha; preço por tamanho entra depois pela edição normal. */
    criarCategoria: (input: NovaCategoriaInput) => Promise<Resultado<number>>;
    criarSabor: (input: NovoSaborInput) => Promise<Resultado<number>>;
    criarProduto: (input: NovoProdutoInput) => Promise<Resultado<number>>;
    criarBorda: (input: NovaBordaInput) => Promise<Resultado<number>>;
    criarAdicional: (input: NovoAdicionalInput) => Promise<Resultado<number>>;
    criarTamanho: (input: NovoTamanhoInput) => Promise<Resultado<number>>;
    atualizarTamanho: (input: import("./types").AtualizarTamanhoInput) => Promise<Resultado<void>>;
    editarItem: (tipo: "sabor"|"produto"|"borda"|"adicional"|"categoria", id: number, nome: string, descricao?: string) => Promise<Resultado<void>>;
    /** Marcar indisponível hoje (seção 5.7) — some do cardápio/TV na hora, sem ser exclusão. */
    definirDisponibilidadeHoje: (
      tipo: "sabor" | "produto",
      id: number,
      disponivel: boolean,
    ) => Promise<Resultado<void>>;
  };
  configuracoes: {
    buscarPrecificacao: () => Promise<ConfiguracoesPrecificacao>;
    salvarPrecificacao: (input: ConfiguracoesPrecificacao) => Promise<Resultado<void>>;
    buscarPix: () => Promise<ConfiguracaoPix>;
    salvarPix: (input: ConfiguracaoPix) => Promise<Resultado<void>>;
    /** Porta do servidor local (Fastify/WebSocket) — o renderer usa pra conectar no realtime, seção "QR de mesa". */
    buscarServidor: () => Promise<{ porta: number; tokenRealtime: string }>;
    /** "Iniciar com o Windows" (seção 10). */
    autostartStatus: () => Promise<boolean>;
    autostartDefinir: (ativo: boolean) => Promise<Resultado<void>>;
  };
  comandas: {
    abrir: (payload: AbrirComandaPayload) => Promise<Resultado<Comanda>>;
    listarAbertas: () => Promise<Comanda[]>;
    buscarAbertaPorMesa: (mesaId: number) => Promise<Comanda | null>;
    buscarComItens: (comandaId: number) => Promise<ComandaComItens | null>;
    adicionarItemPizza: (input: NovoItemPizzaInput) => Promise<Resultado<ComandaItem>>;
    adicionarItemProduto: (input: NovoItemProdutoInput) => Promise<Resultado<ComandaItem>>;
    cancelarItem: (itemId: number, motivo: string) => Promise<Resultado<void>>;
    cancelar: (comandaId: number, motivo: string) => Promise<Resultado<void>>;
    vincularCliente: (id: number, clienteId: number, enderecoId: number) => Promise<Resultado<ComandaComItens>>;
    configurar: (id: number, pagamento: import("./types").FormaPagamento | null, etapa: import("./types").EtapaEntrega) => Promise<Resultado<ComandaComItens>>;
    deliveryEmAndamento: () => Promise<Comanda[]>;
    definirBebidaPromocional: (comandaId: number, escolha: "guarana" | "coca" | "sem") => Promise<Resultado<ComandaComItens>>;
    atualizarStatusItem: (itemId: number, status: ItemStatus) => Promise<Resultado<ComandaItem>>;
    fechar: (input: FecharComandaInput) => Promise<Resultado<FechamentoComandaResultado>>;
    /** Alerta de pedido duplicado (seção 6, item 5) — chamar antes de adicionar, nunca bloqueia sozinho. */
    verificarDuplicado: (input: VerificarPedidoDuplicadoInput) => Promise<boolean>;
    /** Upsell contextual (seção 6, item 3) — null quando não há sugestão a fazer. */
    sugerirUpsell: (comandaId: number) => Promise<SugestaoUpsell | null>;
  };
  /** Todas as operações de caixa agem sobre a sessão aberta no momento — só existe uma por vez (seção 5.6). */
  caixa: {
    buscarAberta: () => Promise<CaixaSessao | null>;
    abrir: (valorAberturaCentavos: number) => Promise<Resultado<CaixaSessao>>;
    fechar: (valorInformadoCentavos: number) => Promise<Resultado<CaixaSessao>>;
    registrarMovimento: (input: RegistrarMovimentoCaixaInput) => Promise<Resultado<MovimentoCaixa>>;
    listarMovimentos: () => Promise<MovimentoCaixa[]>;
    conferencia: () => Promise<Resultado<{valorEsperadoCentavos: number; totalConfirmadoCentavos: number; totalPorForma: {forma: import("./types").FormaPagamento; totalCentavos: number}[]; totalRecebidoDinheiroCentavos: number}>>;
    valorEsperado: () => Promise<Resultado<number>>;
  };
  impressoras: {
    listar: () => Promise<Impressora[]>;
    salvar: (input: SalvarImpressoraInput) => Promise<Impressora>;
    /** Varredura de sub-rede (porta 9100) + mDNS/Bonjour, mesclados (seção 7.3). */
    escanearRede: () => Promise<ImpressoraEncontrada[]>;
    /** Portas COM disponíveis — inclui impressoras Bluetooth já pareadas no Windows (seção 7.1/7.4). */
    listarPortasSeriais: () => Promise<PortaSerialEncontrada[]>;
    listarWindows: () => Promise<import("./types").ImpressoraWindows[]>;
    testar: (destino: import("./types").DestinoImpressora) => Promise<Resultado<ImprimirResultado>>;
  };
  impressao: {
    imprimirCozinha: (comandaId: number, dados?: DadosEntregaInput) => Promise<Resultado<ImprimirResultado>>;
    salvarDadosNota: (comandaId: number, dados: DadosEntregaInput) => Promise<Resultado<ComandaComItens>>;
    imprimirConta: (comandaId: number) => Promise<Resultado<ImprimirResultado>>;
    imprimirEntregador: (
      comandaId: number,
      dados: DadosEntregaInput,
    ) => Promise<Resultado<ImprimirResultado>>;
    /** Ficha impressa com o QR de "peça pelo celular" pra colar na mesa (seção "QR de mesa"). */
    imprimirFichaMesa: (mesaId: number) => Promise<Resultado<ImprimirResultado>>;
    urlFichaMesa: (mesaId: number) => Promise<Resultado<string>>;
    listarFila: () => Promise<FilaImpressaoJob[]>;
    reimprimir: (jobId: number) => Promise<Resultado<void>>;
  };
  /** Snapshot consistente do banco (VACUUM INTO), guardado em `backups/` dentro dos dados do app. */
  backup: {
    criarAgora: () => Promise<Resultado<void>>;
    listar: () => Promise<BackupInfo[]>;
    abrirPasta: () => Promise<Resultado<void>>;
    /** Ação destrutiva: sobrescreve o banco atual e reinicia o app. */
    restaurar: (nomeArquivo: string) => Promise<Resultado<void>>;
    /** Segundo destino opcional (rede/pendrive, seção 10) — copiado a cada backup, melhor-esforço; null = não configurado. */
    buscarPastaSecundaria: () => Promise<string | null>;
    /** Abre o diálogo nativo "Escolher pasta"; null se o operador cancelou. */
    escolherPastaSecundaria: () => Promise<Resultado<string | null>>;
  };
  /** Busca/cadastro de cliente e endereço — tela de cadastro e abertura de pedido delivery (seção 5.5). */
  clientes: {
    buscarPorId: (id: number) => Promise<Cliente | null>;
    buscarPorTelefone: (telefone: string) => Promise<Cliente | null>;
    /** Busca por nome (parcial) ou telefone (parcial); sem termo, lista todos. */
    buscar: (termo?: string) => Promise<Cliente[]>;
    criar: (input: NovoClienteInput) => Promise<Resultado<Cliente>>;
    atualizar: (id: number, input: NovoClienteInput) => Promise<Resultado<Cliente>>;
    listarEnderecos: (clienteId: number) => Promise<Endereco[]>;
    criarEndereco: (input: NovoEnderecoInput) => Promise<Resultado<Endereco>>;
    /** Exclusão lógica (seção 8) — comandas antigas continuam com o clienteId, só some da busca/cadastro. */
    excluir: (id: number) => Promise<Resultado<void>>;
    /** "O de sempre" (seção 6, item 4) — null se o cliente não tem pedido repetido no histórico. */
    buscarPedidoDeSempre: (clienteId: number) => Promise<PedidoDeSempre | null>;
  };
  /** Taxa de entrega por bairro (seção 5.5) — editável, sem afetar comandas já abertas. */
  bairros: {
    listar: () => Promise<BairroTaxa[]>;
    salvar: (input: SalvarBairroTaxaInput) => Promise<Resultado<BairroTaxa>>;
    definirAtivo: (id: number, ativo: boolean) => Promise<Resultado<void>>;
  };
  /** Tela de diagnóstico (seção 7.3/10): rede local, mDNS e clientes conectados. */
  diagnostico: {
    buscarRede: () => Promise<DiagnosticoRede>;
    /** Refixa o IP dos QR codes no IP detectado agora — exige reimprimir as fichas de mesa depois. */
    atualizarIpFicha: () => Promise<Resultado<string>>;
  };
  /**
   * Pedido montado pelo cliente no celular (QR da mesa): fica pendente até o
   * caixa aceitar (vira itens de comanda de verdade) ou recusar.
   */
  pedidosSugeridos: {
    listarPendentes: () => Promise<PedidoSugerido[]>;
    aceitar: (pedidoId: number) => Promise<Resultado<AceitarPedidoSugeridoResultado>>;
    recusar: (pedidoId: number) => Promise<Resultado<void>>;
  };
  /** Alertas operacionais (seção 6, item 7): comanda esquecida / item pronto parado. Polling no renderer. */
  alertas: {
    buscarOperacionais: () => Promise<AlertasOperacionais>;
  };
  /** Roteirização simples de entrega (seção 6, item 9). */
  entregas: {
    listarFila: () => Promise<EntregaRoteirizada[]>;
  };
  /** Sugestão de preço de combo (seção 6, item 10) — insight administrativo, não bloqueia nada. */
  combos: {
    sugerir: () => Promise<SugestaoCombo[]>;
  };
  /** Previsão de demanda e pré-produção (seção 6, item 6). */
  previsaoDemanda: {
    buscar: () => Promise<PrevisaoSaborDemanda[]>;
  };
  /** Relatórios (seção 5.8). */
  emailRelatorios: {
    buscar: () => Promise<import("./types").ConfiguracaoEmailRelatorios>;
    salvar: (input: import("./types").SalvarEmailRelatoriosInput) => Promise<Resultado<void>>;
    testar: () => Promise<Resultado<void>>;
  };
  relatorios: {
    diario: (dataIso: string) => Promise<Resultado<import("./types").RelatorioDiario>>;
    salvarDiarioPdf: (dataIso: string) => Promise<Resultado<boolean>>;
    enviarDiarioEmail: (dataIso: string) => Promise<Resultado<string>>;
    emailDestino: () => Promise<string>;
    historicoPrecos: () => Promise<HistoricoPreco[]>;
    /** `dataIso` opcional (YYYY-MM-DD); sem ele, usa o dia de hoje no fuso local. */
    fechamentoDoDia: (dataIso?: string) => Promise<FechamentoDoDia>;
    rankingSabores: () => Promise<RankingSabor[]>;
    curvaAbcProdutos: () => Promise<ProdutoAbc[]>;
    mapaDeCalor: () => Promise<CelulaMapaCalor[]>;
    tempoPreparo: () => Promise<EstatisticaPreparo[]>;
    cancelamentosEDescontos: () => Promise<RelatorioOperador[]>;
    resumoFinanceiro: (dataInicio: string, dataFim: string) => Promise<ResumoFinanceiro>;
    listarLancamentosFuncionarios: (dataInicio: string, dataFim: string) => Promise<LancamentoFuncionario[]>;
    registrarLancamentoFuncionario: (
      input: NovoLancamentoFuncionarioInput,
    ) => Promise<Resultado<LancamentoFuncionario>>;
    excluirLancamentoFuncionario: (id: number) => Promise<Resultado<void>>;
    imprimirFechamentoDoDia: (dataIso: string) => Promise<Resultado<ImprimirResultado>>;
    /** Salva o texto (CSV) num arquivo escolhido pelo operador via diálogo nativo — `dado: false` se ele cancelou. */
    exportarCsv: (nomeSugerido: string, conteudo: string) => Promise<Resultado<boolean>>;
    /** Exporta a tela de Relatórios inteira (como está na hora) em PDF. */
    exportarPdf: (nomeSugerido: string) => Promise<Resultado<boolean>>;
  };
  /** Estoque e ficha técnica (seção 5.7). */
  estoque: {
    /** Já vem com o nível de alerta calculado (limiar mínimo + ritmo de venda de hoje). */
    listarInsumos: () => Promise<StatusInsumo[]>;
    criarInsumo: (input: NovoInsumoInput) => Promise<Resultado<number>>;
    atualizarInsumo: (id: number, input: AtualizarInsumoInput) => Promise<Resultado<void>>;
    excluirInsumo: (id: number) => Promise<Resultado<void>>;
    /** Compra (entrada) ou ajuste manual (aceita negativo, pra registrar perda/quebra). */
    ajustar: (input: AjustarEstoqueInput) => Promise<Resultado<void>>;
    buscarFichaTecnica: (entidadeTipo: EntidadeFichaTecnica, entidadeId: number) => Promise<ItemFichaTecnica[]>;
    /** Substitui a ficha técnica inteira da entidade. */
    salvarFichaTecnica: (input: SalvarFichaTecnicaInput) => Promise<Resultado<void>>;
    listarMovimentos: (filtros?: {
      categoria?: "ingrediente" | "bebida" | "outro";
      dataInicio?: string;
      dataFim?: string;
      limite?: number;
    }) => Promise<MovimentoEstoqueRelatorio[]>;
    relatorioBebidas: (dataInicio?: string, dataFim?: string) => Promise<RelatorioBebidaEstoque[]>;
  };
  /** Logs rotativos em disco com nível configurável (seção 10). */
  logs: {
    nivelAtual: () => Promise<NivelDeLog>;
    definirNivel: (nivel: NivelDeLog) => Promise<Resultado<void>>;
    abrirPasta: () => Promise<Resultado<void>>;
  };
}
