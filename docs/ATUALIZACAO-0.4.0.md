# Castelinho PDV 0.4.0

Atualização de 27/11/2026 com os ajustes solicitados por Emanuel.

## Pedido do garçom

- A montagem da pizza permanece salva ao trocar de categoria para adicionar bebidas.
- O terminal avisa se existir pizza em montagem que ainda não entrou na rodada e impede o envio parcial nessa situação. Adicione a pizza ou descarte sua montagem antes de enviar.
- A rodada mostra a lista dos itens e pede confirmação antes do envio à cozinha. As alterações ficam bloqueadas durante o envio.
- O computador recebe a notificação. O pedido completo da nova rodada vai para a fila da cozinha. Se a impressora falhar, o pedido permanece no sistema e o operador recebe o aviso da impressão.

## Impressões

- Cozinha, conta do cliente e comprovante mostram todos os sabores, borda, adicionais, observações e valores dos itens.
- O tamanho aparece acima dos sabores, cada um em sua linha, por exemplo:

  Pizza Pequena

  Calabresa

  Quatro queijos

- A via da cozinha inclui logo, valores e o total dos itens daquela via. O endereço aparece exclusivamente nos pedidos de entrega.
- O QR Pix no comprovante aparece somente quando há pagamento Pix. Em pagamento dividido, o QR contém somente a parcela Pix.
- Na nota do entregador, selecione a forma em **Pagamento na entrega**. O QR só aparece ao escolher Pix. Pedido já fechado continua com valor a receber zero.
- **Imprimir comprovante ao confirmar pagamento** começa desmarcado. Receber um pagamento registra e encerra a conta sem imprimir; marque a opção quando quiser o comprovante. Os botões para imprimir a conta e enviar a via à cozinha continuam disponíveis.

## Delivery e retirada

- A busca aceita nome ou telefone e lista os clientes para seleção, mostrando o telefone de cada um. Digitar Marcos pode trazer vários clientes, sem escolher automaticamente o endereço de outro cadastro.
- A abertura de novos pedidos usa Mesa, Retirada ou Delivery. O atalho duplicado de Balcão foi retirado. O caixa financeiro permanece disponível.
- Novos pedidos de entrega ou retirada com pizza incluem **um Guaraná 1 litro grátis por pedido**, independentemente da quantidade de pizzas.
- Em **Bebida de cortesia**, pode trocar por **Coca-Cola 1 litro por mais R$ 3,00** ou escolher sem brinde. Pedidos só de bebidas e pedidos de mesa não recebem a cortesia.
- A promoção usa os produtos Guaraná 1 litro e Coca-Cola 1 litro cadastrados no cardápio e sua ficha de estoque. O preço normal desses produtos não muda.
- Ao retirar a última pizza, o brinde é cancelado e devolvido ao estoque. A troca também devolve a bebida anterior e baixa a nova. Se a bebida estiver indisponível, o painel avisa que o brinde está pendente.
- Pedidos abertos antes da atualização mantêm os itens e valores; o operador pode aplicar a cortesia pelo seletor do pedido.

## Pedidos em aberto

- A lista oferece **Fechar / receber** e **Excluir**. Também é possível excluir na tela do pedido.
- A exclusão exige motivo, cancela os itens, estorna o estoque e libera a mesa quando não há outro atendimento aberto. O histórico e a auditoria permanecem no banco.
- Pedidos pagos não são apagados. Itens já entregues precisam ter a conta recebida, sem devolver silenciosamente consumo já realizado ao estoque.

## Instalação e conferência

Feche o PDV e execute o instalador 0.4.0 no computador da pizzaria. O instalador mantém os dados existentes. Depois de abrir, recarregue a página do garçom no celular para carregar o terminal atualizado.

Validação automatizada inclui envio de pizza e bebida, conteúdo completo das vias, Pix por forma de pagamento, impressão opcional, busca por nome, cortesia por pedido com pizza, troca de R$ 3, estoque e cancelamento. A impressão física deve ser conferida na impressora da pizzaria.
