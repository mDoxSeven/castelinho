import type BetterSqlite3 from "better-sqlite3";

export { openDatabase, type OpenDatabaseOptions } from "./database";
export { runMigrations } from "./migrate";
export { autenticarPorPin, buscarUsuarioPorId, alterarPinUsuario, listarUsuarios, criarUsuario, definirUsuarioAtivo } from "./repositories/auth";
export { buscarMesaPorId, listarMesas, liberarMesa } from "./repositories/mesas";
export {
  buscarCardapio,
  atualizarPrecoSabor,
  atualizarPrecoProduto,
  atualizarPrecoBorda,
  atualizarPrecoAdicional,
  excluirSabor,
  excluirProduto,
  excluirBorda,
  excluirAdicional,
  criarCategoria,
  criarSabor,
  criarProduto,
  criarBorda,
  criarAdicional,
  criarTamanho,
  atualizarTamanho,
  editarItemCardapio,
  definirDisponibilidadeHoje,
  type AtualizarPrecoSaborInput,
  type AtualizarPrecoProdutoInput,
} from "./repositories/cardapio";
export { registrarEvento, registrarAuditoria } from "./repositories/eventos";
export {
  lerConfiguracao,
  lerConfiguracaoOuPadrao,
  buscarConfiguracoesPrecificacao,
  salvarConfiguracoesPrecificacao,
  buscarConfiguracaoPix,
  salvarConfiguracaoPix,
  lerIpFicha,
  fixarIpFicha,
  lerPastaBackupSecundaria,
  definirPastaBackupSecundaria,
} from "./repositories/configuracoes";
export {
  abrirComanda,
  buscarComandaPorId,
  buscarComandaAbertaPorMesa,
  listarComandasAbertas,
  adicionarItemPizza,
  adicionarItemProduto,
  cancelarItem,
  cancelarComanda,
  definirBebidaPromocional,
  atualizarStatusItem,
  buscarItemPorId,
  buscarComandaComItens,
  listarItensParaKds,
  listarComandasProntas,
  fecharComanda,
  listarPagamentosPorComanda,
  calcularPrecoPreviewPizza,
  calcularPrecoPreviewProduto,
  verificarPedidoDuplicado,
  listarAlertasOperacionais,
  type AbrirComandaInput,
  type AdicionarItemPizzaInput,
  type AdicionarItemProdutoInput,
} from "./repositories/comandas";
export {
  criarPedidoSugerido,
  buscarPedidoSugeridoPorId,
  listarPedidosSugeridosPendentes,
  aceitarPedidoSugerido,
  recusarPedidoSugerido,
} from "./repositories/pedidosSugeridos";
export {
  buscarCaixaAberta,
  buscarCaixaPorId,
  abrirCaixa,
  registrarMovimentoCaixa,
  listarMovimentosCaixa,
  calcularValorEsperadoCaixa,
  calcularResumoVendasCaixa,
  fecharCaixa,
} from "./repositories/caixa";
export { criarBackup, validarArquivoBackup } from "./backup";
export { listarFilaDeEntregas } from "./repositories/entregas";
export { buscarPedidoDeSempre } from "./repositories/pedidoDeSempre";
export { sugerirUpsellParaComanda } from "./repositories/upsell";
export { sugerirCombosDoCardapio } from "./repositories/comboSugerido";
export { listarAnomaliasOperacionais } from "./repositories/anomalia";
export { preverDemandaDoDia } from "./repositories/previsaoDemanda";
export {
  listarHistoricoPrecos,
  relatorioFechamentoDoDia,
  rankingDeSabores,
  curvaAbcDeProdutos,
  mapaDeCalorMovimento,
  tempoPreparoPorEstacao,
  relatorioCancelamentosEDescontosPorOperador,
} from "./repositories/relatorios";
export { listarBairrosTaxa, salvarBairroTaxa, definirAtivoBairroTaxa } from "./repositories/bairros";
export {
  atualizarCliente,
  buscarClientePorId,
  buscarClientePorTelefone,
  buscarClientes,
  criarCliente,
  excluirCliente,
  listarEnderecosDoCliente,
  criarEndereco,
} from "./repositories/clientes";
export {
  listarImpressoras,
  buscarImpressoraPorDestino,
  salvarImpressora,
} from "./repositories/impressoras";
export {
  enfileirarImpressao,
  buscarJobParaEnviar,
  marcarEnviando,
  marcarImpresso,
  marcarFalhou,
  listarFila,
  listarJobsParaRetry,
  listarPorComanda as listarFilaPorComanda,
  type EnfileirarInput,
  type JobParaEnviar,
} from "./repositories/filaImpressao";
export {
  criarInsumo,
  listarInsumos,
  atualizarInsumo,
  excluirInsumo,
  ajustarEstoque,
  buscarFichaTecnica,
  salvarFichaTecnica,
  statusDosInsumos,
  listarAlertasEstoque,
  listarMovimentosEstoque,
  relatorioBebidasEstoque,
  sincronizarBebidasDoCardapio,
} from "./repositories/estoque";
export {
  registrarLancamentoFuncionario,
  listarLancamentosFuncionarios,
  excluirLancamentoFuncionario,
  resumoFinanceiro,
} from "./repositories/financeiro";
export type SqliteDatabase = BetterSqlite3.Database;

export { relatorioDiario } from "./repositories/relatorios";
export { aplicarCardapioCastelinho, precisaAtualizarCardapioCastelinho } from "./cardapioCastelinho";

export { configurarPedido, listarDeliveryEmAndamento } from "./repositories/comandas";

export { vincularClienteDelivery } from "./repositories/comandas";
