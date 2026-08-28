# Manual de Operação — Castelinho PDV

Guia rápido pro dia a dia do balcão. Não precisa decorar nada — o sistema
sempre avisa em português o que fazer a seguir, e nenhuma ação séria
(cancelar, excluir, fechar caixa) acontece sem confirmar antes.

## 1. Entrando no sistema

Ao abrir o Castelinho PDV, aparece um teclado numérico. Digite seu **PIN de
4 dígitos** e toque em **Entrar**. Cada perfil (administrador, gerente,
caixa, garçom, cozinha, entregador) tem seu próprio PIN — peça o seu pra
quem administra o sistema.

## 2. Abrindo o caixa

Antes de lançar qualquer venda, abra o caixa:

1. No mapa de mesas, toque em **Caixa** (cabeçalho).
2. Toque em **Abrir caixa**.
3. Informe o valor do fundo de troco (ex.: R$ 100,00) e confirme.

O sistema também já fez um backup automático do banco de dados sozinho ao
ligar — não precisa se preocupar com isso agora.

## 3. Atendendo uma mesa

1. No **mapa de mesas**, toque na mesa livre que o cliente ocupou.
2. Escolha a categoria (Pizzas Salgadas, Pizzas Doces, Bebidas, etc.).
3. Pra pizza: escolha o **tamanho**, depois toque em até 4 **sabores**
   (tocar de novo desmarca — dois sabores tocados vira meio a meio
   automático). Escolha **borda** e **adicionais** se pedidos, e anote
   observações ("sem cebola", "bem assada"...).
4. Toque em **Adicionar à comanda**.
5. Repita pra cada item do pedido. O total aparece sempre no topo da tela.

Pra **balcão** ou **retirada** sem mesa, use o botão correspondente no mapa
de mesas em vez de tocar numa mesa.

## 4. Acompanhando a cozinha

A TV da cozinha (KDS) mostra os itens na ordem em que foram lançados. Cada
item muda de status sozinho conforme a cozinha avança (pendente → em
preparo → pronto); o painel de senhas mostra quando uma comanda inteira
está pronta pra retirada, com som de aviso.

### Usando o tablet do garçom

No tablet conectado ao mesmo Wi-Fi do caixa, abra
`http://<IP-DO-CAIXA>:8420/display/?tela=garcom`. Entre com o PIN do garçom,
toque na mesa e monte a rodada pelo cardápio. O botão **Enviar à cozinha**
grava os itens na comanda, identifica o funcionário, baixa o estoque e imprime
somente a rodada nova na impressora da cozinha. A aba **Comanda** mostra os
itens já lançados e permite cancelar um item ainda não entregue, sempre com motivo.

Se a impressora estiver desligada, a venda não é perdida: o pedido fica salvo e
a impressão entra na fila de novas tentativas. O cardápio aberto pelo QR do
cliente continua separado e exige aprovação da equipe antes de ir à cozinha.

## 5. Cancelando um item

Item errado ou cliente desistiu? Abra a comanda, toque no item e em
**Cancelar**, digite o motivo e confirme. O item some do total mas o
registro fica guardado (pra auditoria). **Item já entregue não pode ser
cancelado.**

## 6. Fechando a conta

1. Na comanda, toque em **Fechar conta**.
2. Confirme se o cliente aceita a **taxa de serviço** (10%, opcional).
3. Aplique um **desconto** se for o caso, informando o motivo.
4. Escolha a(s) **forma(s) de pagamento** — dá pra dividir entre várias
   (ex.: metade no cartão, metade no PIX) e dividir igualmente entre um
   número de pessoas.
5. Em dinheiro, informe o valor recebido — o **troco** é calculado
   sozinho e a gaveta abre automaticamente.
6. Confirme. O recibo sai impresso, com QR code do Pix se configurado.

## 7. Fechando o caixa no fim do dia

1. Toque em **Caixa** → **Fechar caixa**.
2. Conte o dinheiro da gaveta e informe o valor — é uma **conferência
   cega**: o sistema só mostra a diferença depois de você informar,
   pra não induzir a resposta.
3. Confirme. Sai um relatório impresso com o total por forma de
   pagamento, sangrias/suprimentos do dia e a conferência. Um backup do
   banco de dados também é feito automaticamente nesse momento.

## 8. QR de mesa (cliente pede pelo celular)

Cada mesa tem uma ficha com QR code (imprima em Configurações → mesa
desejada → **Imprimir ficha**). O cliente escaneia, vê o cardápio, pode
chamar o garçom com um toque e até montar o próprio pedido — mas ele **não
vai direto pra cozinha**: fica pendente até você **aceitar** ou **recusar**
numa notificação na tela.

## 9. Delivery

Ao abrir um pedido de delivery, busque o cliente pelo telefone (ou cadastre
na hora). O endereço e a taxa do bairro já vêm preenchidos se o cliente já
tiver pedido antes. Uma notinha com o endereço sai impressa pro entregador.

## 10. Cardápio, estoque e indisponibilidade

Em **Cardápio**, dá pra criar/editar sabor, produto, borda, adicional,
categoria e tamanho, e marcar **"Indisponível hoje"** com um toque quando
acabar algum ingrediente — o item some na hora do cardápio e da TV, sem
precisar excluir nada.

Em **Estoque**, cadastre os insumos (ex.: "Queijo mussarela", em gramas) e
associe cada sabor/produto/borda/adicional a quanto ele consome por venda
(a "ficha técnica"). A partir daí, toda venda baixa o estoque sozinha, e um
aviso aparece (sino no canto da tela) quando um insumo está baixo ou
prestes a acabar.

As **bebidas do cardápio já aparecem automaticamente no estoque** e cada
unidade vendida baixa uma unidade. Quando chegar mercadoria, toque em
**Ajustar → Compra (entrada)**, informe a quantidade, o custo total e uma
observação. O sistema grava data, operador, saldo e recalcula o custo médio.
Na mesma tela ficam o relatório separado de bebidas e o histórico completo
de entradas, vendas, estornos e ajustes.

## 11. Relatórios

Em **Relatórios**, veja o fechamento do dia, ranking de sabores, curva ABC
de produtos, mapa de calor de movimento, tempo médio de preparo e
cancelamentos/descontos por operador — tudo exportável em CSV ou PDF, e o
fechamento do dia também pode ser impresso como cupom.

O bloco **Resultado geral** permite escolher um período e mostra vendas,
custo do estoque vendido, custos com funcionários, lucro bruto e líquido,
margens e lucro médio por comanda. Em **Pagamentos e descontos de
funcionários**, registre pagamentos (aumentam a despesa) e descontos
(reduzem o saldo líquido pago), sempre com nome, valor, data e descrição.

## 12. Se algo der errado

- **Faltou luz / o computador travou:** ao ligar de novo, o sistema reabre
  sozinho com as comandas exatamente como estavam.
- **Impressora não respondeu:** o pedido fica na fila e tenta de novo
  sozinho; a tela de **Diagnóstico** mostra o status de cada impressora e
  o erro mais recente.
- **Precisa desfazer algo grave:** em Configurações → Backup, dá pra
  restaurar um backup anterior (o sistema guarda os últimos 14 dias). É
  uma ação séria — confirme com cuidado, o app reinicia depois.
- **Dúvida sobre impressora, Bluetooth ou TV:** veja `docs/HARDWARE.md`.
