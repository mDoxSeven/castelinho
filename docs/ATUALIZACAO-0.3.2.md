# Castelinho PDV 0.3.2

A nota da cozinha inclui o endereço somente em pedidos do tipo **delivery**.

- Imprime o endereço e o bairro selecionados no pedido, além de complemento e referência quando cadastrados.
- Inclui o endereço tanto na impressão completa da cozinha quanto na impressão de apenas uma nova rodada de itens.
- Pedidos de mesa, balcão e retirada continuam sem endereço na via da cozinha.
- A via da cozinha mantém tamanhos, sabores, bordas e observações, sem preços ou Pix.
- Se um delivery estiver sem endereço vinculado, mostra “não informado”, sem selecionar outro endereço do cliente.

## Instalação

Feche o PDV e execute `Castelinho-PDV-Instalador-0.3.2-x64.exe` sobre a instalação existente. A atualização mantém os dados da pizzaria.

## Verificação

Testes cobrem a restrição por tipo de pedido, leitura do endereço selecionado no banco, impressão completa e por rodada, ausência de endereço e renderização nos formatos de 58 e 80 mm. A impressão física deve ser conferida na impressora da pizzaria.
