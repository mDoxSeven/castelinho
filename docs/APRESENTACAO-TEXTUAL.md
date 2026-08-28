# Castelinho PDV — apresentação textual completa

## 1. Resumo executivo

O Castelinho PDV é um sistema de ponto de venda e gestão operacional criado para a Pizzaria Castelinho. Ele concentra comandas, pedidos, caixa, cozinha, atendimento por QR Code, delivery, estoque, relatórios, impressão térmica e alertas em uma única aplicação. O produto foi desenhado para funcionar prioritariamente no Windows e continuar operando sem internet: os dados ficam em um banco SQLite local e a comunicação com TVs, tablets e celulares ocorre pela rede interna do estabelecimento.

O sistema está identificado como versão `0.1.0` e a documentação informa que as dez fases planejadas foram concluídas. O código confirma uma solução funcionalmente ampla: desktop React/Electron, display web responsivo, servidor HTTP/WebSocket local, 13 migrações versionadas e 34 tabelas persistentes no esquema final. Em 28/08/2026, os 443 testes unitários e de integração passaram; o repositório também contém 10 cenários E2E em Playwright.

## 2. Problema que o projeto resolve

Uma pizzaria precisa sincronizar balcão, salão, cozinha, retirada, entrega, caixa e estoque. Quando essas áreas usam anotações soltas ou ferramentas desconectadas, surgem erros de preço, pedidos duplicados, perda de comandas, atraso na cozinha, divergência de caixa e falta de rastreabilidade.

O Castelinho transforma esse fluxo em uma cadeia única:

1. o operador entra com PIN;
2. abre o caixa e uma comanda de mesa, balcão, retirada ou delivery;
3. monta os itens, incluindo pizzas de até quatro sabores;
4. o pedido chega à cozinha por impressão e pelo KDS;
5. os status são atualizados em tempo real;
6. o sistema baixa o estoque conforme a ficha técnica;
7. a conta é fechada com desconto, taxa, múltiplos pagamentos e troco;
8. os eventos alimentam auditoria, relatórios, previsões e sugestões.

## 3. Público e modelo operacional

O sistema possui perfis de administrador, gerente, caixa, garçom, cozinha e entregador. O login usa PIN numérico de 4 a 6 dígitos, armazenado com `scrypt`, salt aleatório e comparação resistente a ataques de tempo.

Além da operação desktop, existe um terminal web de garçom para tablets. Garçom, gerente ou administrador entra com PIN, abre ou retoma mesas, lança rodadas diretamente na comanda, consulta itens e cancela itens permitidos com motivo. Não existe um segundo caixa desktop completo conectado ao principal.

## 4. Visão da arquitetura

O repositório usa workspaces npm e separa responsabilidades em aplicações e pacotes:

| Componente | Responsabilidade |
|---|---|
| `apps/desktop` | Aplicação Electron: processo principal, preload seguro e interface React do caixa |
| `apps/display` | Aplicação React/Vite aberta no navegador: KDS, painel de senhas, cardápio do cliente e terminal do garçom |
| `packages/shared` | Tipos, contratos IPC, schemas Zod, moeda, telefone e segurança do PIN |
| `packages/core` | Regras puras: preços, caixa, forno, alertas, inteligência, relatórios e estoque |
| `packages/db` | SQLite, migrações, seed e repositórios de persistência |
| `packages/printing` | ESC/POS, layouts de cupom, QR Pix, rede, serial e descoberta |
| `packages/realtime` | Servidor e cliente WebSocket e catálogo de eventos |

O renderer React não acessa Node.js diretamente. O preload expõe uma API controlada chamada `window.castelinho`, e o processo principal trata as chamadas por IPC. A janela usa `contextIsolation: true` e `nodeIntegration: false`. O servidor Fastify, na porta padrão 8420, serve o display e as rotas REST; o WebSocket apenas avisa que algo mudou, e as telas então recarregam o estado correto pela API.

## 5. Ciclo de inicialização

Ao abrir o aplicativo, o processo principal:

1. abre o SQLite e aplica as migrações;
2. executa o seed idempotente na primeira utilização;
3. inicializa o logger rotativo;
4. registra os handlers IPC;
5. sobe o servidor HTTP e WebSocket em `0.0.0.0:8420`;
6. anuncia o serviço por mDNS;
7. inicia o retry periódico da fila de impressão;
8. cria um backup e agenda novos backups a cada 30 minutos;
9. abre a janela Electron de 1280 × 800, com mínimo de 1024 × 640.

Falhas periféricas, como porta HTTP ocupada, disco secundário indisponível ou impressora desligada, são tratadas como melhor esforço para não impedir a operação principal.

## 6. Telas e navegação

### Desktop

- **Login:** teclado numérico e autenticação por PIN.
- **Home:** mapa de mesas e atalhos para balcão, retirada, delivery, caixa e áreas administrativas.
- **Pedido:** catálogo, busca, montagem de pizza, resumo da comanda, cancelamento e fechamento.
- **Caixa:** abertura, sangria, suprimento, movimentos e fechamento cego.
- **Cardápio:** preços, categorias, sabores, produtos, bordas, adicionais, tamanhos e disponibilidade do dia.
- **Clientes:** cadastro, busca por telefone, endereços e exclusão lógica.
- **Entregas:** fila roteirizada por bairro e ordem de prontidão.
- **Estoque:** insumos, ajustes, compras, ficha técnica e níveis de alerta.
- **Relatórios:** indicadores comerciais e operacionais, CSV, PDF e cupom.
- **Configurações:** precificação, Pix, impressoras, QR de mesa, backup, logs e inicialização com Windows.
- **Diagnóstico:** rede, endereço do painel, clientes conectados, impressoras, fila e erros recentes.

### Display web

- **KDS:** fila da cozinha, status de preparo, estimativa do forno, sugestão de fornada e aviso de falha de impressão.
- **Painel de senhas:** comandas prontas para retirada e alerta sonoro.
- **Cardápio da mesa:** catálogo, montagem de pizza, chamada de garçom, envio e acompanhamento da aprovação do pedido.
- **Terminal do garçom:** login por PIN no tablet, mapa de mesas, cardápio completo, carrinho de rodada, consulta/cancelamento de itens e envio com impressão automática na cozinha.

## 7. Comandas e pedidos

Há quatro tipos de comanda: mesa, balcão, retirada e delivery. Uma comanda permanece aberta até o fechamento e pode conter pizzas ou produtos comuns. Os itens percorrem os estados `pendente`, `em_preparo`, `pronto` e `entregue`.

Uma pizza admite de um a quatro sabores, tamanho, borda, adicionais, quantidade e observações. Os sabores ficam em uma tabela associativa com a fração de cada um. O preço unitário é calculado quando o item é lançado e armazenado em centavos, preservando o valor histórico mesmo que o cardápio mude posteriormente.

O cancelamento exige motivo, registra usuário e horário e não apaga o registro. Um item entregue não pode ser cancelado. O cancelamento também estorna o consumo de estoque exatamente uma vez.

## 8. Precificação

O sistema suporta três políticas para pizzas com vários sabores:

- **maior valor:** cobra o sabor mais caro;
- **média aritmética:** soma os preços e divide pelo número de sabores;
- **proporcional:** cada sabor paga sua fração `1/N` do próprio preço.

A configuração inicial usa a política proporcional. Bordas podem ser cobradas uma vez por pizza ou multiplicadas pela quantidade de sabores; a configuração inicial usa cobrança por pizza. Adicionais são somados por preço e quantidade. Todos os valores monetários são inteiros em centavos, evitando erros de ponto flutuante.

## 9. Caixa e pagamento

O caixa possui sessões de abertura e fechamento. A abertura registra o fundo de troco. Sangrias e suprimentos exigem valor, motivo e usuário. O fechamento usa conferência cega: primeiro o operador informa o valor contado, depois o sistema revela o esperado e a diferença.

O fechamento da comanda suporta dinheiro, débito, crédito, Pix, vale-refeição e fiado. Também permite múltiplas formas na mesma conta, divisão igual entre pessoas, desconto com motivo, taxa de serviço opcional e cálculo automático de troco. A soma dos pagamentos é validada contra o valor devido.

O Pix é gerado localmente no padrão BR Code, sem depender de API externa. O recibo pode acionar o pulso de abertura da gaveta.

## 10. Cozinha, forno e retirada

O KDS lista somente itens ativos e não entregues. A cozinha avança o status e o WebSocket notifica as demais telas. Quando todos os itens ativos de uma comanda estão prontos, ela aparece no painel de senhas; itens cancelados não impedem a prontidão.

Para pizzas, o sistema classifica o porte pelas fatias e simula lotes FIFO em um forno padrão de seis pizzas. Os tempos padrão são 10 minutos para pequena, 13 para média e 17 para grande. Cada lote leva o tempo da pizza mais lenta. A sugestão de fornada agrupa pizzas do mesmo porte dentro de uma tolerância de cinco minutos, sem segurar pedidos antigos indefinidamente.

## 11. QR de mesa e pedido do cliente

A ficha impressa da mesa contém um QR Code para o endereço local do caixa. O primeiro IP usado fica fixado na configuração; uma mudança de rede exige atualização explícita, evitando que uma simples reimpressão altere silenciosamente as fichas.

No celular, o cliente pode consultar o cardápio, montar pizzas, chamar o garçom e enviar uma sugestão de pedido. Esse pedido nunca chega diretamente à cozinha. Ele entra como `pendente`; o caixa aceita ou recusa. No aceite, o servidor recalcula e valida os itens, abre ou reutiliza a comanda da mesa e só então cria os itens reais e imprime. Essa fronteira protege preço, disponibilidade e operação contra dados arbitrários do navegador.

As rotas públicas locais principais são: saúde, KDS, senhas, cardápio, chamada de garçom, criação/consulta de pedido sugerido e atualização de status do KDS.

## 12. Delivery e clientes

Clientes podem ser encontrados por telefone normalizado e possuir múltiplos endereços. Cada endereço pode se associar a um bairro com taxa configurável. Ao abrir a comanda, a taxa é copiada para o pedido, ficando “congelada”; mudanças futuras no cadastro do bairro não alteram vendas antigas.

O sistema oferece “o de sempre” quando identifica a mesma composição em pelo menos dois pedidos históricos do cliente. Para saída, uma nota de entregador contém endereço, complemento, referência e dados do pedido.

A entrega foi deliberadamente simplificada: não há aplicativo de entregador, geolocalização, status completo de rota nem caixa separado. A roteirização ordena bairros pela entrega pronta há mais tempo e agrupa pedidos do mesmo bairro.

## 13. Cardápio e dados iniciais

O cardápio distingue sabores de pizza e produtos comuns. Ambos têm preço por tamanho. Cadastros relevantes usam exclusão lógica, preservando histórico. Um item pode ser marcado como indisponível apenas naquele dia sem ser excluído.

O seed inicial cria seis usuários/perfis, 10 mesas, 20 clientes, 40 sabores salgados, 10 doces, calzones, esfihas, porções, bebidas, sobremesas, quatro bordas, seis adicionais, tamanhos e bairros. O seed só roda quando não há usuários, por isso não duplica conteúdo em reinicializações.

## 14. Estoque e ficha técnica

Os insumos usam unidades `g`, `kg`, `ml`, `l` e `un`. Cada sabor, produto, borda ou adicional pode ter uma ficha técnica com os insumos consumidos. Ao lançar uma venda, o estoque é baixado automaticamente; pizzas de vários sabores consomem a fração correspondente de cada ficha; quantidade maior que um multiplica o consumo.

Todo movimento de venda, estorno, compra ou ajuste é append-only e guarda o saldo resultante. O nível considera tanto o estoque mínimo quanto a projeção baseada no ritmo de consumo do dia: zerado é crítico; projeção de até duas horas é crítica; até quatro horas é baixa.

## 15. Doze funções inteligentes

1. **Estimativa do forno:** simula lotes FIFO e recalcula o tempo previsto.
2. **Sugestão de fornada:** agrupa pizzas do mesmo porte com tolerância de cinco minutos.
3. **Upsell contextual:** após pelo menos cinco comandas com pizza, sugere o item associado em pelo menos 20% delas e que ainda não esteja no pedido.
4. **Pedido de sempre:** detecta uma composição repetida pelo cliente em pelo menos dois pedidos.
5. **Duplicidade:** alerta para item equivalente lançado na mesma comanda nos últimos três minutos; avisa, mas não bloqueia.
6. **Previsão de demanda:** usa o mesmo dia da semana e faixa de horário, exigindo pelo menos dois dias distintos.
7. **Comanda esquecida:** alerta após mais de 40 minutos sem atividade.
8. **Item pronto parado:** alerta após mais de 10 minutos aguardando retirada.
9. **Anomalia operacional:** compara cancelamentos, descontos e sangrias entre operadores; sinaliza a partir de três ocorrências e 2,5 vezes a média dos pares.
10. **Roteirização:** agrupa entregas por bairro e respeita a mais antiga.
11. **Combo sugerido:** identifica pares com pelo menos cinco coocorrências e propõe desconto padrão de 15%.
12. **Confirmação de impressão:** destaca a falha da via da cozinha após esgotar as tentativas e permite reimpressão.

Essas funções são algoritmos determinísticos e explicáveis, não modelos externos de IA. Isso combina com o requisito offline e torna os resultados testáveis.

## 16. Relatórios

O módulo oferece:

- fechamento do dia por canal, quantidade de pedidos, faturamento e ticket médio;
- ranking de sabores por quantidade e receita proporcional;
- curva ABC de produtos pela participação acumulada na receita;
- mapa de calor com 168 células, combinando sete dias e 24 horas;
- tempo médio de preparo e percentual dentro do SLA por estação;
- cancelamentos e descontos por operador;
- histórico de alterações de preço;
- previsão de demanda e sugestões de combo.

As saídas podem ser exportadas para CSV e PDF. O fechamento do dia também possui layout de cupom térmico.

## 17. Impressão e hardware

A impressão utiliza comandos ESC/POS crus e não depende do spooler do Windows. São aceitas conexões de rede pela porta 9100 e conexões serial/COM. Impressoras Bluetooth são pareadas no Windows e aparecem como porta COM; o aplicativo não implementa pareamento Bluetooth próprio.

Existem destinos separados para cozinha, bar, caixa e entrega. Os layouts incluem via de cozinha, conta, entregador, recibo, relatório de caixa, ficha QR de mesa e fechamento do dia. A descoberta procura impressoras na sub-rede e também anuncia o servidor por mDNS.

A fila é persistida antes do envio. Jobs passam por `pendente`, `enviando`, `impresso` ou `falhou`, guardando tentativas e último erro. O retry periódico reduz o risco de perder pedidos quando a impressora fica temporariamente indisponível.

## 18. Banco, consistência e auditoria

O banco SQLite é criado em `%APPDATA%\Castelinho PDV\castelinho.db`. As 13 migrações evoluem o esquema de fundação até estoque e gestão financeira. Há 34 tabelas finais distribuídas entre identidade, catálogo, vendas, impressão, caixa, delivery, QR, estoque, funcionários e auditoria.

As principais garantias são:

- chaves estrangeiras e restrições `CHECK` nos estados;
- índices para consultas operacionais;
- preços armazenados em centavos;
- transações nos fluxos compostos dos repositórios;
- soft delete em cadastros;
- tabela de eventos append-only para mudanças relevantes;
- auditoria de ações administrativas e financeiras;
- histórico de estoque append-only.

## 19. Backup, logs e recuperação

O aplicativo faz backup ao iniciar, a cada 30 minutos e no fechamento do caixa. Os arquivos ficam na pasta de dados do aplicativo, com retenção de 14 dias. É possível configurar uma cópia secundária em rede ou pendrive; se o destino estiver ausente, o backup local continua válido.

Antes de restaurar, o sistema cria um backup de segurança do banco atual. Em seguida fecha a conexão, troca o arquivo e reinicia. Logs são rotativos e têm nível configurável. Também há opção de iniciar junto com o Windows.

## 20. Qualidade e testes

O projeto contém testes em cinco pacotes e cenários E2E no desktop. Em 28/08/2026, o comando `npm test` compilou os pacotes e aprovou:

| Pacote | Testes aprovados |
|---|---:|
| shared | 7 |
| core | 155 |
| printing | 55 |
| realtime | 2 |
| db | 224 |
| **Total** | **443** |

Os 10 cenários Playwright existentes cobrem login, clientes, QR de mesa, pedido por QR, delivery, diagnóstico, backup/restauração e fechamento de caixa. Eles não foram executados nesta análise, pois exigem o fluxo gráfico Electron e build de produção.

## 21. Instalação, desenvolvimento e distribuição

Requisitos: Windows 10/11 e Node.js 20 ou superior. O fluxo de desenvolvimento é:

```powershell
npm install
npm run setup
npm run dev
```

O build completo usa `npm run build`. O instalador NSIS é criado em `apps/desktop/dist` por `npm run dist -w apps/desktop`.

O Electron está fixado em `36.9.5` para combinar com o binário pré-compilado do `better-sqlite3`. O empacotamento usa `asar: false`, `npmRebuild: false` e `signAndEditExecutable: false` por limitações documentadas de symlinks e ferramentas nativas na máquina de desenvolvimento.

## 22. Limitações e riscos atuais

- O produto é centrado em um único computador principal; não há sincronização entre várias instâncias desktop.
- O servidor local aceita CORS amplo e algumas rotas operacionais não têm autenticação de rede; a confiança está na LAN. Convém isolar o Wi‑Fi operacional ou adicionar autenticação antes de redes menos confiáveis.
- O banco permanece local; a cópia externa depende de pasta secundária configurada.
- O instalador não possui assinatura digital e pode gerar aviso do SmartScreen.
- Bluetooth depende do pareamento e da porta COM do Windows.
- A rota não usa coordenadas ou trânsito, apenas agrupamento por bairro.
- As funções inteligentes dependem de volume histórico mínimo e não substituem julgamento operacional.
- O Electron está tecnicamente defasado por compatibilidade com o módulo nativo; atualizações exigem validar ABI e prebuild.
- A recomendação do README para excluir `node_modules` do antivírus melhora estabilidade nessa máquina, mas amplia risco operacional; idealmente deve ser substituída por cadeia de build assinada e ambiente controlado.

## 23. Próximos passos recomendados

1. Assinar digitalmente o instalador e automatizar releases reproduzíveis.
2. Adicionar autenticação e autorização às rotas HTTP/KDS, além de restringir CORS.
3. Executar E2E em CI com ambiente Windows e publicar relatórios de cobertura.
4. Criar rotina orientada de restauração e teste periódico dos backups.
5. Planejar a atualização de Electron e `better-sqlite3` quando houver prebuild compatível.
6. Se a operação crescer, introduzir segundo caixa desktop com sincronização e concorrência controladas.
7. Adicionar observabilidade de falhas de impressão, backup e banco com indicadores no diagnóstico.

## 24. Conclusão

O Castelinho PDV é mais que uma tela de pedidos: é uma plataforma operacional local que acompanha a venda desde a mesa até o fechamento e a análise do dia. Seus pontos mais fortes são a independência da internet, a separação modular, o cuidado com persistência, a fila de impressão, a auditabilidade e a boa cobertura automatizada das regras críticas. As principais evoluções para uso mais amplo estão em segurança de rede, distribuição assinada, atualização da plataforma e suporte real a múltiplos terminais.
