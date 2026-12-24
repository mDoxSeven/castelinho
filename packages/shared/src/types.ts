/** Perfis de acesso do sistema (seção 5.9 do escopo). */
export const PERFIS = [
  "administrador",
  "gerente",
  "caixa",
  "garcom",
  "cozinha",
  "entregador",
] as const;
export type PerfilCodigo = (typeof PERFIS)[number];

export interface Usuario {
  id: number;
  nome: string;
  perfil: PerfilCodigo;
  ativo: boolean;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export const MESA_STATUS = [
  "livre",
  "ocupada",
  "aguardando_pedido",
  "em_preparo",
  "pronto",
  "conta_pedida",
  "em_pagamento",
] as const;
export type MesaStatus = (typeof MESA_STATUS)[number];

export interface Mesa {
  id: number;
  numero: number;
  nome: string | null;
  capacidade: number;
  status: MesaStatus;
}

/**
 * "pizza_salgada"/"pizza_doce" usam a lista de `sabores` na montagem do item.
 * "produto" é um item de catálogo normal (bebida, calzone, esfiha, porção, sobremesa).
 */
export const CATEGORIA_TIPOS = ["pizza_salgada", "pizza_doce", "produto"] as const;
export type CategoriaTipo = (typeof CATEGORIA_TIPOS)[number];

export interface Categoria {
  id: number;
  nome: string;
  tipo: CategoriaTipo;
  ordem: number;
}

export interface Tamanho {
  id: number;
  codigo: string;
  nome: string;
  ordem: number;
  fatias: number | null;
  ativo?: boolean;
  maxSabores?: number;
}

export interface Produto {
  id: number;
  categoriaId: number;
  nome: string;
  descricao: string | null;
  ativo: boolean;
  disponivelHoje: boolean;
  precos: ProdutoPreco[];
}

export interface ProdutoPreco {
  tamanhoId: number;
  precoCentavos: number;
}

export interface Sabor {
  id: number;
  categoriaId: number;
  nome: string;
  descricao: string | null;
  ativo: boolean;
  disponivelHoje: boolean;
  precos: SaborPreco[];
}

export interface SaborPreco {
  tamanhoId: number;
  precoCentavos: number;
}

export interface Borda {
  id: number;
  nome: string;
  precoCentavos: number;
  ativo: boolean;
  precoDefinido?: boolean;
}

export interface Adicional {
  id: number;
  nome: string;
  precoCentavos: number;
  ativo: boolean;
}

/** Cadastro (seção 5.7) — cria a linha do cardápio; preços por tamanho entram depois pela edição normal. */
export interface NovaCategoriaInput {
  nome: string;
  tipo: CategoriaTipo;
  ordem?: number;
}

export interface NovoSaborInput {
  categoriaId: number;
  nome: string;
  descricao?: string;
  precos?: Array<{ tamanhoId: number; precoCentavos: number }>;
}

export interface NovoProdutoInput {
  categoriaId: number;
  nome: string;
  descricao?: string;
  precoCentavos?: number;
}

export interface NovaBordaInput {
  nome: string;
  precoCentavos: number;
}

export interface NovoAdicionalInput {
  nome: string;
  precoCentavos: number;
}

export interface NovoTamanhoInput {
  codigo: string;
  nome: string;
  ordem?: number;
  fatias?: number;
  maxSabores?: number;
  ativo?: boolean;
}

export interface AtualizarTamanhoInput {
  id: number;
  nome: string;
  fatias?: number;
  maxSabores: number;
  ativo: boolean;
}

/** Estoque e ficha técnica (seção 5.7). */
export const UNIDADES_INSUMO = ["g", "kg", "ml", "l", "un"] as const;
export type UnidadeInsumo = (typeof UNIDADES_INSUMO)[number];

export type NivelEstoque = "ok" | "baixo" | "critico";
export type CategoriaInsumo = "ingrediente" | "bebida" | "outro";

export interface Insumo {
  id: number;
  nome: string;
  unidade: UnidadeInsumo;
  estoqueAtual: number;
  estoqueMinimo: number;
  ativo: boolean;
  categoria: CategoriaInsumo;
  produtoId: number | null;
  /** Custo médio por unidade em milésimos de centavo (permite custo preciso por g/ml). */
  custoMedioMillicentavos: number;
}

/** Insumo com o nível de alerta já calculado (limiar mínimo + ritmo de venda das últimas horas). */
export interface StatusInsumo extends Insumo {
  nivel: NivelEstoque;
  consumoNaJanela: number;
}

export interface NovoInsumoInput {
  nome: string;
  unidade: UnidadeInsumo;
  estoqueMinimo: number;
  estoqueInicial?: number;
  categoria?: CategoriaInsumo;
  produtoId?: number;
  /** Custo total do estoque inicial, em centavos. */
  custoInicialCentavos?: number;
}

export interface AtualizarInsumoInput {
  nome?: string;
  unidade?: UnidadeInsumo;
  estoqueMinimo?: number;
  categoria?: CategoriaInsumo;
}

/** Entidade vendável que pode ter ficha técnica — mesmo conjunto usado no histórico de preços. */
export type EntidadeFichaTecnica = "sabor" | "produto" | "borda" | "adicional";

export interface ItemFichaTecnica {
  insumoId: number;
  insumoNome: string;
  unidade: UnidadeInsumo;
  quantidade: number;
}

export interface SalvarFichaTecnicaInput {
  entidadeTipo: EntidadeFichaTecnica;
  entidadeId: number;
  itens: Array<{ insumoId: number; quantidade: number }>;
}

export type TipoMovimentoEstoque = "venda" | "estorno" | "ajuste" | "compra";

export interface AjustarEstoqueInput {
  insumoId: number;
  /** Positivo em compra/entrada; ajuste aceita negativo pra registrar perda/quebra. */
  quantidade: number;
  tipo: "ajuste" | "compra";
  observacao?: string;
  /** Na compra, custo total da quantidade recebida. */
  custoTotalCentavos?: number;
}

export interface MovimentoEstoqueRelatorio {
  id: number;
  insumoId: number;
  insumoNome: string;
  categoria: CategoriaInsumo;
  unidade: UnidadeInsumo;
  tipo: TipoMovimentoEstoque;
  quantidade: number;
  saldoApos: number;
  custoTotalCentavos: number;
  observacao: string | null;
  usuarioNome: string | null;
  dataIso: string;
}

export interface RelatorioBebidaEstoque {
  produtoId: number;
  insumoId: number;
  nome: string;
  estoqueAtual: number;
  estoqueMinimo: number;
  entradas: number;
  saidas: number;
  custoMedioUnitarioCentavos: number;
  valorEmEstoqueCentavos: number;
  ultimaEntradaIso: string | null;
}

export type TipoLancamentoFuncionario = "pagamento" | "desconto";

export interface LancamentoFuncionario {
  id: number;
  funcionarioNome: string;
  tipo: TipoLancamentoFuncionario;
  valorCentavos: number;
  dataCompetencia: string;
  descricao: string | null;
  usuarioNome: string;
  criadoEm: string;
}

export interface NovoLancamentoFuncionarioInput {
  funcionarioNome: string;
  tipo: TipoLancamentoFuncionario;
  valorCentavos: number;
  dataCompetencia: string;
  descricao?: string;
}

export interface ResumoFinanceiro {
  dataInicio: string;
  dataFim: string;
  vendasCentavos: number;
  custoMercadoriasVendidasCentavos: number;
  pagamentosFuncionariosCentavos: number;
  descontosFuncionariosCentavos: number;
  custoFuncionariosLiquidoCentavos: number;
  taxaOnlineCentavos: number;
  custosTotaisCentavos: number;
  lucroBrutoCentavos: number;
  lucroLiquidoCentavos: number;
  margemBrutaPercentual: number;
  margemLiquidaPercentual: number;
  comandas: number;
  lucroMedioPorComandaCentavos: number;
}

/** Alerta de estoque baixo/prestes a acabar (seção 5.7), exibido junto dos demais alertas operacionais. */
export interface AlertaEstoqueBaixo {
  insumoId: number;
  insumoNome: string;
  unidade: UnidadeInsumo;
  estoqueAtual: number;
  estoqueMinimo: number;
  nivel: NivelEstoque;
}

/** Logs rotativos com nível configurável (seção 10). */
export const NIVEIS_DE_LOG = ["error", "warn", "info", "debug"] as const;
export type NivelDeLog = (typeof NIVEIS_DE_LOG)[number];

export interface Cliente {
  id: number;
  nome: string;
  telefone: string;
  email: string | null;
  observacoes: string | null;
}

export interface NovoClienteInput {
  nome: string;
  telefone: string;
  email?: string;
  observacoes?: string;
}

/** Taxa de entrega por bairro (seção 5.5) — editável, mas o valor cobrado fica congelado na comanda ao abrir o pedido. */
export interface BairroTaxa {
  id: number;
  nome: string;
  taxaCentavos: number;
  ativo: boolean;
}

export interface SalvarBairroTaxaInput {
  nome: string;
  taxaCentavos: number;
}

export interface Endereco {
  id: number;
  clienteId: number;
  bairroTaxaId: number | null;
  bairroNome: string | null;
  endereco: string;
  complemento: string | null;
  referencia: string | null;
}

export interface NovoEnderecoInput {
  clienteId: number;
  bairroTaxaId?: number;
  endereco: string;
  complemento?: string;
  referencia?: string;
}

/** Política de preço para pizza meio a meio / múltiplos sabores (seção 2). */
export const POLITICA_MEIO_A_MEIO = ["maior_valor", "media_aritmetica", "proporcional"] as const;
export type PoliticaMeioAMeio = (typeof POLITICA_MEIO_A_MEIO)[number];

/** Forma de cobrança de borda/adicional em pizza com múltiplos sabores (seção 2). */
export const BORDA_CHARGE_MODE = ["por_pizza", "por_sabor"] as const;
export type BordaChargeMode = (typeof BORDA_CHARGE_MODE)[number];

export interface ConfiguracoesPrecificacao {
  politicaMeioAMeio: PoliticaMeioAMeio;
  bordaChargeMode: BordaChargeMode;
  taxaServicoPercentual: number;
}

/** Categoria já carregando seus sabores (pizza) ou produtos (demais itens). */
export interface CategoriaCardapio extends Categoria {
  sabores: Sabor[];
  produtos: Produto[];
}

export interface Cardapio {
  categorias: CategoriaCardapio[];
  tamanhos: Tamanho[];
  bordas: Borda[];
  adicionais: Adicional[];
}

export const COMANDA_TIPOS = ["mesa", "balcao", "retirada", "delivery"] as const;
export type ComandaTipo = (typeof COMANDA_TIPOS)[number];

export const COMANDA_STATUS = ["aberta", "fechada"] as const;
export type ComandaStatus = (typeof COMANDA_STATUS)[number];

export const ITEM_STATUS = ["pendente", "em_preparo", "pronto", "entregue"] as const;
export type ItemStatus = (typeof ITEM_STATUS)[number];

export type EtapaEntrega = "recebido" | "cozinha" | "em_preparo" | "pronto" | "saiu_entrega" | "entregue";

export interface Comanda {
  dadosEntregaNota?: DadosEntregaInput | null;
  pagamentoPrevisto?: FormaPagamento | null;
  etapaEntrega?: EtapaEntrega;
  bebidaPromocional?: "guarana" | "coca" | "sem" | null;
  id: number;
  tipo: ComandaTipo;
  mesaId: number | null;
  clienteId: number | null;
  enderecoId: number | null;
  /** Congelada no momento da abertura do pedido — não muda se a taxa do bairro mudar depois (seção 5.5). */
  taxaEntregaCentavos: number | null;
  status: ComandaStatus;
  observacoes: string | null;
  abertaEm: string;
  fechadaEm: string | null;
}

export interface ComandaItemSabor {
  saborId: number;
  nome: string;
  fracao: number;
}

export interface ComandaItemAdicional {
  adicionalId: number;
  nome: string;
  quantidade: number;
}

export interface ComandaItem {
  bebidaPromocional?: "guarana" | "coca" | null;
  id: number;
  comandaId: number;
  tipo: "pizza" | "produto";
  produtoId: number | null;
  produtoNome: string | null;
  tamanhoId: number | null;
  tamanhoNome: string | null;
  bordaId: number | null;
  bordaNome: string | null;
  quantidade: number;
  precoUnitarioCentavos: number;
  status: ItemStatus;
  criadoEm: string;
  canceladoEm: string | null;
  canceladoMotivo: string | null;
  sabores: ComandaItemSabor[];
  adicionais: ComandaItemAdicional[];
  observacoes: string[];
}

export interface ComandaComItens extends Comanda {
  itens: ComandaItem[];
  totalCentavos: number;
}

/** Entrada para lançar uma pizza (1 a 4 sabores) numa comanda. */
export interface NovoItemPizzaInput {
  comandaId: number;
  tamanhoId: number;
  saborIds: number[];
  bordaId?: number;
  adicionalIds?: number[];
  observacoes?: string[];
}

/** Entrada para lançar um produto de catálogo comum (bebida, calzone, esfiha, porção, sobremesa). */
export interface NovoItemProdutoInput {
  comandaId: number;
  produtoId: number;
  tamanhoId: number;
  quantidade?: number;
  adicionalIds?: number[];
  observacoes?: string[];
}

/**
 * Confere se um item igual já foi lançado na mesma comanda há pouco tempo
 * (seção 6, item 5) — erro comum de operador dar duplo-toque em "adicionar".
 */
export interface VerificarPedidoDuplicadoInput {
  comandaId: number;
  tipo: "pizza" | "produto";
  tamanhoId: number;
  saborIds?: number[];
  produtoId?: number;
  bordaId?: number;
  adicionalIds?: number[];
}

/**
 * Pedido montado pelo cliente no celular (QR da mesa) — sem `comandaId`
 * porque a comanda só existe (ou é aberta) quando o caixa aceita o pedido,
 * não no momento em que o cliente envia (seção "QR de mesa" / pedido via QR).
 */
export interface ItemSugeridoPizzaInput extends Omit<NovoItemPizzaInput, "comandaId"> {
  tipo: "pizza";
}
export interface ItemSugeridoProdutoInput extends Omit<NovoItemProdutoInput, "comandaId"> {
  tipo: "produto";
}
export type ItemSugeridoInput = ItemSugeridoPizzaInput | ItemSugeridoProdutoInput;

/** "O de sempre" (seção 6, item 4) — combinação de itens mais repetida no histórico do cliente. */
export interface PedidoDeSempre {
  itens: ItemSugeridoInput[];
  vezes: number;
}

/** Fechamento do dia (seção 5.8) — soma sobre os pagamentos do dia, não por sessão de caixa. */
export type CanalVenda = "salao" | "retirada" | "delivery";

export interface FechamentoDoDia {
  totalVendidoCentavos: number;
  numeroComandas: number;
  ticketMedioCentavos: number;
  totalPorForma: Array<{ forma: string; totalCentavos: number }>;
  totalPorCanal: Array<{ canal: CanalVenda; totalCentavos: number; numeroComandas: number }>;
}

/** Ranking de sabores (seção 5.8) — ordenado por quantidade vendida, não por receita. */
export interface RankingSabor {
  nome: string;
  quantidade: number;
  receitaCentavos: number;
}

/** Curva ABC de produtos (seção 5.8) — classe A concentra até 80% da receita acumulada, B até 95%, C o resto. */
export interface ProdutoAbc {
  nome: string;
  quantidade: number;
  receitaCentavos: number;
  percentualReceita: number;
  percentualAcumulado: number;
  classe: "A" | "B" | "C";
}

/** Mapa de calor de movimento (seção 5.8) — sempre as 168 células (7 dias × 24 horas), incluindo as vazias. */
export interface CelulaMapaCalor {
  diaSemana: number;
  hora: number;
  contagem: number;
}

/**
 * Tempo médio de preparo por estação e taxa de SLA (seção 5.8) — "estação" é
 * o tipo do item (pizza/produto), já que o KDS ainda é fila única.
 */
export interface EstatisticaPreparo {
  estacao: string;
  quantidade: number;
  mediaMinutos: number;
  dentroDoSlaPercentual: number;
}

/** Relatório de cancelamentos e descontos por operador (seção 5.8). */
export interface RelatorioOperador {
  usuarioId: number;
  usuarioNome: string;
  cancelamentos: number;
  valorCanceladoCentavos: number;
  descontos: number;
  valorDescontoCentavos: number;
}

/** Histórico de alteração de preço (seção 5.7) — lido direto da auditoria, sem tabela nova. */
export interface HistoricoPreco {
  dataIso: string;
  usuarioNome: string;
  itemDescricao: string;
  precoAnteriorCentavos: number | null;
  precoNovoCentavos: number;
}

/** Sugestão de upsell contextual (seção 6, item 3) — sempre com o "porquê", nunca bloqueante. */
export interface SugestaoUpsell {
  descricao: string;
  taxa: number;
  amostras: number;
}

/**
 * Sugestão de preço de combo (seção 6, item 10) — sem custo de ingrediente
 * cadastrado no sistema, os valores aqui são todos reais (preço avulso
 * observado no histórico e desconto de bundle), nunca uma "margem" inventada.
 */
export interface SugestaoCombo {
  descricaoA: string;
  descricaoB: string;
  vezes: number;
  precoAvulsoSomadoCentavos: number;
  precoComboSugeridoCentavos: number;
  economiaClienteCentavos: number;
}

export interface NovoPedidoSugeridoInput {
  mesaId: number;
  itens: ItemSugeridoInput[];
}

export const STATUS_PEDIDO_SUGERIDO = ["pendente", "aceito", "recusado"] as const;
export type StatusPedidoSugerido = (typeof STATUS_PEDIDO_SUGERIDO)[number];

export interface PedidoSugerido {
  id: number;
  mesaId: number;
  mesaNumero: number | null;
  itens: ItemSugeridoInput[];
  totalEstimadoCentavos: number;
  status: StatusPedidoSugerido;
  criadoEm: string;
  respondidoEm: string | null;
}

/** Resultado de aceitar um pedido sugerido: os itens já entraram numa comanda de verdade. */
export interface AceitarPedidoSugeridoResultado {
  comandaId: number;
  itens: ComandaItem[];
}

/** Cardápio que a tela do cliente (QR da mesa) recebe pela rota pública — inclui a política de preço da pizza. */
export interface CardapioCliente extends Cardapio {
  precificacao: ConfiguracoesPrecificacao;
}

/** Alerta de comanda esquecida (seção 6, item 7) — sem novo lançamento há mais de 40 minutos. */
export interface AlertaComandaEsquecida {
  comandaId: number;
  tipo: ComandaTipo;
  mesaId: number | null;
  mesaNumero: number | null;
  minutosParada: number;
}

/** Item pronto e não retirado/entregue há mais de 10 minutos (seção 6, item 7). */
export interface AlertaItemProntoParado {
  itemId: number;
  comandaId: number;
  tipo: ComandaTipo;
  mesaId: number | null;
  mesaNumero: number | null;
  descricao: string;
  minutosParado: number;
}

export interface AlertaImpressaoFalhou {
  jobId: number;
  comandaId: number;
  tipo: ComandaTipo;
  mesaId: number | null;
  mesaNumero: number | null;
  tentativas: number;
  ultimoErro: string | null;
}

/**
 * Anomalia operacional (seção 6, item 8): operador com cancelamentos,
 * descontos ou sangrias de hoje bem acima da média dos outros operadores
 * ativos hoje — sempre comparando com os colegas, nunca acusando sozinho.
 */
export interface AnomaliaOperacional {
  usuarioId: number;
  usuarioNome: string;
  tipo: "cancelamento" | "desconto" | "sangria";
  contagem: number;
  mediaDosOutros: number;
}

/** Previsão de demanda e pré-produção (seção 6, item 6) — pra decidir quanto pré-preparar antes do horário de pico. */
export interface PrevisaoSaborDemanda {
  saborNome: string;
  mediaPorDia: number;
  sugestaoPreparoUnidades: number;
  diasComDados: number;
}

export interface AlertasOperacionais {
  comandasEsquecidas: AlertaComandaEsquecida[];
  itensProntosParados: AlertaItemProntoParado[];
  impressoesFalhas: AlertaImpressaoFalhou[];
  anomalias: AnomaliaOperacional[];
  estoqueBaixo: AlertaEstoqueBaixo[];
}

export const DESTINOS_IMPRESSORA = ["cozinha", "bar", "caixa", "entrega"] as const;
export type DestinoImpressora = (typeof DESTINOS_IMPRESSORA)[number];

/**
 * "serial" cobre tanto impressoras seriais antigas quanto impressoras
 * Bluetooth (seção 7.4) — o pareamento em si é feito no Bluetooth do
 * Windows, que expõe o dispositivo pareado como uma porta COM virtual; o
 * Castelinho só precisa falar com essa porta, sem stack de Bluetooth
 * próprio.
 */
export const TIPOS_CONEXAO_IMPRESSORA = ["rede", "serial", "windows"] as const;
export type TipoConexaoImpressora = (typeof TIPOS_CONEXAO_IMPRESSORA)[number];

export interface Impressora {
  id: number;
  destino: DestinoImpressora;
  nome: string;
  tipoConexao: TipoConexaoImpressora;
  host: string | null;
  porta: number | null;
  caminhoSerial: string | null;
  nomeWindows?: string | null;
  baudRate?: number;
  papelMm?: 58 | 80;
  ativa: boolean;
}

export interface ImpressoraEncontrada {
  host: string;
  origem: "rede" | "mdns";
}

export interface PortaSerialEncontrada {
  caminho: string;
  fabricante: string | null;
}

export type SalvarImpressoraInput =
  | { destino: DestinoImpressora; nome: string; tipoConexao: "rede"; host: string; porta: number }
  | { destino: DestinoImpressora; nome: string; tipoConexao: "serial"; caminhoSerial: string; baudRate?: number }
  | { destino: DestinoImpressora; nome: string; tipoConexao: "windows"; nomeWindows: string; papelMm?: 58 | 80 };

export interface ImpressoraWindows { nome: string; descricao: string; padrao: boolean; status: number }

export interface DiagnosticoRede {
  ipsLocais: string[];
  /** IP gravado nos QR codes já impressos (fichas de mesa) — fixo até o operador atualizar de propósito. */
  ipFicha: string | null;
  porta: number;
  urlDisplay: string | null;
  clientesConectados: number;
  mdnsAtivo: boolean;
}

export const TIPOS_IMPRESSAO = [
  "cozinha",
  "conta",
  "entregador",
  "recibo",
  "relatorio_caixa",
  "mesa_qr",
  "fechamento_dia",
] as const;
export type TipoImpressao = (typeof TIPOS_IMPRESSAO)[number];

export const STATUS_FILA_IMPRESSAO = ["pendente", "enviando", "impresso", "falhou"] as const;
export type StatusFilaImpressao = (typeof STATUS_FILA_IMPRESSAO)[number];

export interface FilaImpressaoJob {
  id: number;
  impressoraId: number;
  impressoraNome: string;
  comandaId: number | null;
  tipo: TipoImpressao;
  status: StatusFilaImpressao;
  tentativas: number;
  ultimoErro: string | null;
  createdAt: string;
}

export interface DadosEntregaInput {
  bairro?: string;
  taxaEntregaCentavos?: number;
  enderecoOuObservacao: string;
  complemento?: string;
  referencia?: string;
  telefoneCliente?: string;
  valorAReceberCentavos: number;
  trocoParaCentavos?: number;
  formaPagamento?: FormaPagamento;
}

/** Item pronto pra tela da TV (seção 5.3) — atravessa a fronteira HTTP até o navegador da cozinha. */
export interface ItemKds {
  itemId: number;
  comandaId: number;
  comandaTipo: ComandaTipo;
  mesaId: number | null;
  descricao: string;
  observacoes: string[];
  status: ItemStatus;
  criadoEm: string;
  /** Estimativa dinâmica pela fila do forno (seção 6, item 1) — null pra produto ou item que já saiu da fila. */
  minutosEstimados: number | null;
  /** Sugestão de fornada (seção 6, item 2): mesmo id = assar junto. Null quando não há sugestão de agrupamento. */
  fornadaId: number | null;
  /** Reimpressão inteligente (seção 6, item 12): a via da cozinha dessa comanda esgotou as tentativas de impressão. */
  impressaoFalhou: boolean;
}

/** Comanda pronta pra retirar — painel de senhas (seção 5.4). */
export interface ComandaPronta {
  comandaId: number;
  tipo: ComandaTipo;
  mesaId: number | null;
}

/** Sugestão de sequência de saída pras entregas prontas (seção 6, item 9). */
export interface EntregaRoteirizada {
  comandaId: number;
  bairro: string | null;
  endereco: string | null;
  clienteNome: string | null;
  posicao: number;
  motivo: string;
}

/** Formas de pagamento aceitas (seção 5.6). */
export const FORMAS_PAGAMENTO = ["dinheiro", "debito", "credito", "pix", "online", "fiado"] as const;
export type FormaPagamento = (typeof FORMAS_PAGAMENTO)[number] | "vale_refeicao";

export interface PagamentoInput {
  forma: FormaPagamento;
  /** Quanto desse pagamento conta pro total da conta (não é o valor físico entregue em dinheiro). */
  valorCentavos: number;
  /** Só faz sentido pra dinheiro: se > valorCentavos, gera troco. */
  valorRecebidoCentavos?: number;
}

export interface DescontoInput {
  tipo: "valor" | "percentual";
  valor: number;
  motivo: string;
}

export interface FecharComandaInput {
  comandaId: number;
  pagamentos: PagamentoInput[];
  taxaServicoAceita: boolean;
  desconto?: DescontoInput;
  imprimirComprovante?: boolean;
}

export interface Pagamento {
  id: number;
  comandaId: number;
  forma: FormaPagamento;
  valorCentavos: number;
  trocoCentavos: number | null;
  createdAt: string;
}

export interface FechamentoComandaResultado {
  acrescimoCreditoCentavos?: number;
  comanda: Comanda;
  totalOriginalCentavos: number;
  descontoCentavos: number;
  taxaServicoCentavos: number;
  totalDevidoCentavos: number;
  pagamentos: Pagamento[];
  pixBRCode: string | null;
  impressao?: { impresso: boolean; mensagem?: string };
}

export const STATUS_CAIXA = ["aberta", "fechada"] as const;
export type StatusCaixaSessao = (typeof STATUS_CAIXA)[number];

export interface CaixaSessao {
  id: number;
  status: StatusCaixaSessao;
  abertaEm: string;
  fechadaEm: string | null;
  valorAberturaCentavos: number;
  valorFechamentoInformadoCentavos: number | null;
  valorFechamentoEsperadoCentavos: number | null;
  diferencaCentavos: number | null;
}

export const TIPOS_MOVIMENTO_CAIXA = ["sangria", "suprimento"] as const;
export type TipoMovimentoCaixa = (typeof TIPOS_MOVIMENTO_CAIXA)[number];

export interface MovimentoCaixa {
  id: number;
  tipo: TipoMovimentoCaixa;
  valorCentavos: number;
  motivo: string;
  createdAt: string;
}

export interface RegistrarMovimentoCaixaInput {
  tipo: TipoMovimentoCaixa;
  valorCentavos: number;
  motivo: string;
}

export interface ConfiguracaoPix {
  chave: string;
  nomeRecebedor: string;
  cidade: string;
}

/** Um backup salvo em disco (pasta `backups/` dentro dos dados do app). */
export interface BackupInfo {
  nomeArquivo: string;
  tamanhoBytes: number;
  criadoEm: string;
}

export interface TotalPorFormaPagamento {
  forma: FormaPagamento;
  totalCentavos: number;
}

/** Resumo de vendas de uma sessão de caixa (seção 5.6/7.1) — base do relatório impresso no fechamento. */
export interface ResumoVendasCaixa {
  taxaOnlineCentavos?: number;
  totalVendidoCentavos: number;
  numeroComandas: number;
  totalPorForma: TotalPorFormaPagamento[];
}

/** Resumo por dia calendário, independente da sessão de caixa. */
export interface RelatorioDiario {
  dataIso: string;
  geradoEm: string;
  vendas: FechamentoDoDia;
  financeiro: ResumoFinanceiro;
  suprimentosCentavos: number;
  sangriasCentavos: number;
  pedidosAbertos: number;
  itensVendidos: {
    quantidadePizzas: number;
    quantidadeProdutos: number;
    pizzasPorTamanho: Array<{ tamanhoId: number | null; tamanhoNome: string; quantidade: number; totalCentavos: number }>;
    produtosPorTamanho: Array<{ produtoNome: string; tamanhoNome: string; quantidade: number; totalCentavos: number }>;
    saboresPorTamanho: Array<{ saborNome: string; tamanhoNome: string; quantidadeEquivalente: number }>;
  };
}

export interface ConfiguracaoEmailRelatorios {
  destinatario: string;
  remetente: string;
  servidor: string;
  porta: number;
  seguranca: "tls" | "starttls";
  usuario: string;
  senhaConfigurada: boolean;
}

export type SalvarEmailRelatoriosInput = Omit<ConfiguracaoEmailRelatorios, "senhaConfigurada"> & { senha?: string };
