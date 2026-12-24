# Castelinho PDV 0.3.0

O terminal do garçom permite montar pizzas e adicionar bebidas pelo celular na rede local, envia a rodada para a comanda no computador e solicita a via de cozinha somente dos itens novos.

- Corrigida a tela branca ao adicionar itens em navegadores HTTP sem `crypto.randomUUID`.
- Adicionados atalhos visíveis para pizza e bebida/produto, rolagem no celular e botão de envio que cabe na tela.
- O computador recebe um aviso de novo pedido do garçom e atualiza a comanda que estiver aberta.
- A impressão conserva o modelo de cozinha. Se não houver impressora exclusiva da cozinha, usa a configurada para o caixa. Falhas de envio permanecem na fila quando existe uma impressora configurada.
- O relatório diário, seu PDF, o anexo por e-mail e a impressão incluem pizzas por tamanho, quantidade e valor dos produtos e sabores separados por tamanho.
- Uma pizza meio a meio conta como uma pizza no total por tamanho. A quantidade de cada sabor respeita sua fração.
- A ação **Liberar mesa** aparece no mapa do computador e no terminal do garçom. Uma comanda vazia é encerrada; com consumo, ela continua aberta no balcão com os mesmos itens e valores. A ação exige confirmação e registra auditoria.

## Atualização

Feche o PDV e execute `Castelinho-PDV-Instalador-0.3.0-x64.exe` sobre a instalação existente. Os dados permanecem na pasta de dados do usuário; o instalador não exclui pedidos, cadastros ou backups. Reabra o PDV e recarregue a página do garçom no celular para carregar os novos arquivos.

O detalhamento usa itens não cancelados de comandas fechadas no dia selecionado. Os valores dos itens são apresentados antes de descontos e taxa de serviço; o resumo financeiro continua apresentando os pagamentos registrados.

## Validação

Testes automatizados cobrem contagem por tamanho, meio a meio, pagamentos divididos, exclusão de cancelados e pedidos abertos, liberação de mesa, preservação de consumo, recebimento de pizza e bebida pela API, notificação do computador e impressão somente da nova rodada com transporte simulado.

A conferência no aparelho físico e na impressora da pizzaria depende do ambiente de instalação. O teste gráfico não pôde iniciar o Electron no ambiente restrito de preparação; testes de transporte em sockets locais também encontram restrição de rede nesse ambiente.
