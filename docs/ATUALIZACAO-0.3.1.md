# Castelinho PDV 0.3.1

O comprovante de fechamento do delivery reúne logo, itens, valores, pagamento, QR Code Pix e dados de entrega na mesma via.

- A conta para o cliente e o recibo de fechamento incluem nome, telefone, endereço, bairro, complemento e referência cadastrados no pedido.
- A impressão usa o endereço selecionado para aquela comanda. Não escolhe outro endereço do cliente quando o vínculo está ausente.
- O recibo mantém os cálculos de taxa, desconto, total, pagamentos e troco.
- A nota do entregador apresenta o valor a receber em uma linha própria, em negrito, para evitar perda do valor na lateral da bobina.
- Com chave Pix configurada, a nota do entregador inclui QR Code com o valor a receber e o nome do recebedor. Imprimir essa nota não registra pagamento nem fecha a comanda.
- Uma comanda já fechada mostra valor a receber zerado na nota do entregador, sem novo QR de cobrança.

## Instalação

Feche o PDV e execute `Castelinho-PDV-Instalador-0.3.1-x64.exe` sobre a instalação existente. A atualização preserva os dados da pizzaria.

Confira a chave, o nome do recebedor e a cidade em Configurações / Pix. Os dados de entrega vêm do cliente e do endereço selecionados ao abrir o delivery.

## Verificação

Os testes cobrem o envio dos dados de cadastro à impressão, seleção entre vários endereços, fechamento com desconto e Pix, renderização no driver Windows em 58 e 80 mm, valor da nota do entregador, ausência de chave e prevenção de nova cobrança de pedido já fechado. O transporte de impressão é simulado; a legibilidade no papel depende da conferência na impressora da pizzaria.
