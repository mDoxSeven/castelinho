# Changelog

As mudanças relevantes deste projeto serão registradas neste arquivo.

## [0.4.10] - 2026-12-16

- Delivery e retirada: um Guaraná 1 L grátis por pizza, ou troca por Coca-Cola 1 L por R$ 3,00 por unidade.
- Quantidade de cortesias sincronizada com as pizzas ativas e o estoque; vias de cozinha, cliente, entregador e recibo mostram o total de bebidas promocionais.
- Pedidos abertos anteriormente podem ser recalculados pelo seletor de cortesia sem alterar pedidos fechados.

## [0.4.3] - 2026-11-28

- Confirmacao de pagamento e troco antes de imprimir delivery. A via da cozinha inclui os dados da entrega, cobranca e QR Pix.

## [0.4.2] - 2026-11-27

- Pagamento na cozinha e QR Pix, acrescimo de 5% no credito, etapas de delivery e cupons em negrito com tamanho centralizado.

## [0.4.1] - 2026-11-27

- Sabores, borda e endereço do entregador ganharam destaque em negrito.
- O caixa registra pagamentos online recebidos pelo app de delivery. A via do entregador indica quando o pedido já foi pago pelo app.
- O relatório desconta 10% de cada pagamento online e inclui a taxa no resultado líquido.
- A taxa de serviço é opcional e exclusiva de pedidos de mesa.

## [0.4.0] - 2026-11-27

- Montagem da pizza preservada ao alternar categorias no celular do garçom, com revisão da rodada antes de enviar à cozinha.
- Vias completas com tamanho, sabores em linhas separadas, borda, adicionais, observações e valores; endereço na cozinha somente para entrega.
- Impressão opcional ao receber pagamento; Pix somente na forma correspondente, inclusive na nota do entregador.
- Busca de clientes de delivery por nome ou telefone, com escolha entre nomes repetidos.
- Fechar/receber e excluir pedidos em aberto com motivo, auditoria, estorno de estoque e bloqueio da reimpressão de pedidos excluídos.
- Uma cortesia Guaraná 1 L por pedido de entrega/retirada com pizza; troca por Coca-Cola 1 L por R$ 3,00.
- Novos pedidos usam Mesa, Retirada ou Delivery; removido o atalho duplicado Balcão.

Detalhes e instruções de atualização: [notas da versão](docs/ATUALIZACAO-0.4.0.md).

## [0.1.0] - 2026-08-28

### Incluído

- PDV desktop offline-first com mesas, balcão, retirada e delivery.
- Caixa, pagamentos múltiplos, Pix, desconto, taxa e fechamento cego.
- Cardápio completo e montagem de pizzas com até quatro sabores.
- KDS, painel de senhas, QR de mesa e terminal de garçom para tablet.
- Impressão ESC/POS por rede ou porta serial, com fila persistente.
- Estoque com ficha técnica, baixa automática, bebidas vinculadas e custo médio.
- Resultado financeiro com vendas, CMV, lucro e lançamentos de funcionários.
- Relatórios, alertas operacionais, backup, auditoria e funções inteligentes.
- Instalador NSIS para Windows e documentação operacional/técnica.

### Corrigido

- O pacote Windows agora inclui o display web usado pelo KDS, painel de senhas,
  QR de mesa e terminal do garçom.
