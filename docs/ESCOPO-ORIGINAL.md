# PROMPT — Sistema de Comandas e Pedidos "Pizzaria Castelinho"

> Copie tudo abaixo da linha e cole como prompt para o agente de código.
> Ajuste os campos marcados com `⟨…⟩` conforme a realidade da sua pizzaria.

---

## 1. PAPEL E OBJETIVO

Você é um engenheiro de software sênior especializado em sistemas de PDV (ponto de venda) para food service. Construa, do zero e de forma completa e funcional, o **Castelinho PDV** — um sistema desktop de comandas e pedidos para a Pizzaria Castelinho.

O sistema deve rodar **100% local (offline-first)**, sem depender de internet para operar, e deve integrar em rede local: **computador (caixa/atendimento), TV (painel da cozinha e painel de senhas) e impressoras locais**, com suporte a **Bluetooth** e **Wi-Fi**.

Entregue código real, executável e organizado — não pseudocódigo, não esqueleto vazio. Cada arquivo criado deve estar completo e funcionando.

---

## 2. CONTEXTO DO NEGÓCIO

- **Nome:** Pizzaria Castelinho
- **Operação:** salão com mesas, balcão, retirada, delivery próprio e integração manual de pedidos vindos de apps.
- **Produtos:** pizzas (broto/média/grande/família), pizzas doces, calzones, esfihas, porções, bebidas, sobremesas, bordas recheadas, adicionais.
- **Regras críticas do ramo:**
  - Pizza **meio a meio / até 4 sabores**, com política de preço configurável (maior valor, média aritmética ou proporcional).
  - **Bordas recheadas** e **adicionais** cobrados por sabor ou por pizza (configurável).
  - **Observações por item** ("sem cebola", "bem assada", "massa fina", "cortar em 8").
  - **Comanda por mesa** que acumula pedidos ao longo do tempo, com fechamento único ou **divisão de conta** (por pessoa ou por item).
  - **Taxa de serviço 10%** opcional, aceita ou recusada no fechamento.
  - **Taxa de entrega por bairro/faixa de distância**.
  - **Fila do forno** é o gargalo: o tempo de preparo depende de quantas pizzas já estão na fila.

---

## 3. STACK TÉCNICA OBRIGATÓRIA

Use exatamente esta stack, salvo justificativa técnica forte:

| Camada | Tecnologia |
|---|---|
| Aplicativo desktop | **Electron** (Windows 10/11 como alvo principal, empacotável para Linux) |
| UI | **React 18 + TypeScript + Vite** |
| Estilo | **Tailwind CSS** + componentes próprios (sem dependência de design system pesado) |
| Estado | **Zustand** (simples, sem boilerplate) |
| Backend embarcado | **Node.js + Fastify** rodando dentro do processo principal do Electron |
| Banco de dados | **SQLite** via `better-sqlite3`, com migrations versionadas |
| Tempo real | **WebSocket** (`ws`) — servidor local que alimenta TV, tablets e segundo caixa |
| Impressão | **ESC/POS** próprio (sem depender de driver do Windows), via `node-thermal-printer` ou implementação própria de buffer |
| Empacotamento | **electron-builder** → instalador `.exe` (NSIS) com atualização local |
| Testes | **Vitest** (unitário) + **Playwright** (fluxos críticos de UI) |

**Requisito arquitetural:** o computador do caixa roda como **servidor**. TV, tablets de garçom e terminais extras se conectam a ele pela rede local (Wi-Fi) via navegador ou instância Electron em modo cliente. Se a máquina servidora cair, os clientes devem exibir aviso claro e reconectar sozinhos.

---

## 4. ARQUITETURA

```
castelinho/
├─ apps/
│  ├─ desktop/            # Electron: main + preload + renderer (React)
│  │  ├─ main/            # janelas, tray, descoberta de rede, impressão, bluetooth
│  │  ├─ preload/         # bridge segura (contextIsolation: true, sem nodeIntegration)
│  │  └─ renderer/        # UI: caixa, salão, delivery, admin
│  └─ display/            # Web app leve p/ TV (KDS + painel de senhas), abre em qualquer browser
├─ packages/
│  ├─ core/               # regras de negócio puras (preço, comanda, fila do forno) — testável sem UI
│  ├─ db/                 # schema, migrations, repositórios
│  ├─ printing/           # ESC/POS: layouts, fila de impressão, drivers (USB/Rede/Bluetooth)
│  ├─ realtime/           # servidor + cliente WebSocket, eventos tipados
│  └─ shared/             # tipos, DTOs, validação (zod), utilitários
└─ docs/
```

**Princípios:**
- Toda regra de preço e de fluxo de comanda mora em `packages/core`, sem importar React nem Electron, coberta por testes unitários.
- Comunicação renderer ↔ main **apenas** via canais IPC declarados no preload. `contextIsolation: true`, `nodeIntegration: false`.
- Eventos de domínio tipados (`pedido.criado`, `item.pronto`, `comanda.fechada`, `impressao.falhou`) que alimentam TV, sons e logs.
- **Event sourcing leve:** grave toda mudança de estado de comanda numa tabela de eventos append-only, para auditoria e para reconstruir o dia em caso de falha.

---

## 5. MÓDULOS FUNCIONAIS

### 5.1 Atendimento / Salão
- Mapa visual de mesas com status por cor: livre, ocupada, aguardando pedido, em preparo, pronto, conta pedida, em pagamento.
- Abrir comanda por **mesa**, **balcão**, **retirada**, **delivery** ou **senha**.
- Juntar e separar mesas; transferir itens entre comandas; transferir comanda inteira.
- Cadastro rápido de cliente **buscando pelo telefone**: se já existe, traz nome, endereços e histórico.
- Contador de tempo visível por comanda (tempo desde abertura, tempo desde último item).

### 5.2 Lançamento de Pedido
- Busca instantânea com **tolerância a erro de digitação** ("calabreza" → Calabresa) e busca por número do sabor.
- Teclado numérico grande e atalhos de teclado para operação rápida sem mouse.
- Montagem de pizza em passos: tamanho → sabores (1 a 4, com preço recalculado ao vivo) → borda → adicionais → observações.
- Grade de produtos com foto opcional, agrupada por categoria, otimizada para toque.
- **Combos e promoções** com regras por dia da semana e faixa de horário.
- Repetir último item, duplicar item, cancelar item **com motivo obrigatório** e registro de quem cancelou.
- Cada item carrega status próprio: `pendente → em preparo → pronto → entregue`.

### 5.3 Cozinha (KDS na TV)
- Painel em tela cheia, legível a 3 metros, alto contraste, tipografia grande.
- Cards de pedido em colunas por estação: **Forno**, **Montagem**, **Fritura/Porções**, **Bebidas**, **Expedição**.
- Cores por SLA: verde (dentro do tempo), amarelo (perto do limite), vermelho pulsante (atrasado).
- Som e destaque visual quando entra pedido novo ou quando algo estoura o tempo.
- Marcar item/pedido como pronto por toque na TV (se touch), por teclado numérico, ou por botão no caixa.
- Modo "bump bar": números de 1 a 9 dão baixa nos cards correspondentes.
- Coluna lateral com **fila do forno** e capacidade ocupada.

### 5.4 Painel de Senhas (segunda TV ou tela dividida)
- Lista grande de senhas **Em preparo** e **Pronto para retirar**.
- Chamada com som e animação ao promover uma senha.
- Espaço configurável para logo, cardápio rotativo ou promoções entre as chamadas.

### 5.5 Delivery
- Cadastro de endereço com complemento e ponto de referência; múltiplos endereços por cliente.
- **Taxa por bairro** ou por faixa de distância, tabelada e editável.
- Fila de entregas, atribuição a entregador, status: `aguardando → em rota → entregue`.
- **Agrupamento por proximidade**: sugerir despachar juntos pedidos do mesmo bairro que saem em até ⟨15⟩ minutos.
- Impressão de romaneio do entregador com endereços e valores a receber.
- Fechamento de caixa do entregador (valores recebidos vs. esperados).

### 5.6 Caixa e Pagamento
- Formas de pagamento: dinheiro (com cálculo de troco), débito, crédito, **Pix (com QR code impresso)**, vale-refeição, fiado/cliente cadastrado.
- **Pagamento múltiplo** na mesma conta.
- Divisão de conta: igual entre N pessoas, ou por item selecionado.
- Desconto por valor ou percentual, **com permissão por perfil e motivo registrado**.
- Abertura e fechamento de caixa com sangria, suprimento e conferência cega (o operador digita o valor antes de ver o esperado).
- Comando de **abertura de gaveta** via impressora (pulso ESC/POS).

### 5.7 Cardápio e Estoque
- CRUD de categorias, produtos, tamanhos, sabores, bordas, adicionais, combos.
- **Ficha técnica**: cada produto consome N unidades de insumos; a venda baixa o estoque automaticamente.
- Alerta de estoque baixo e de insumo prestes a acabar considerando o ritmo de venda do dia.
- Marcar sabor como **indisponível hoje** com um clique — some do cardápio e da TV imediatamente.
- Histórico de alteração de preço.

### 5.8 Relatórios e Fechamento
- Fechamento do dia: total por forma de pagamento, por canal (salão/retirada/delivery), ticket médio, número de comandas.
- Ranking de sabores e **curva ABC** de produtos.
- Mapa de calor de movimento por dia da semana × hora.
- Tempo médio de preparo por estação e taxa de pedidos fora do SLA.
- Relatório de cancelamentos e descontos por operador.
- Exportação em **CSV e PDF**; impressão do fechamento em cupom.

### 5.9 Usuários e Permissões
- Perfis: **Administrador, Gerente, Caixa, Garçom, Cozinha, Entregador**.
- Login por PIN numérico de 4 a 6 dígitos (rápido no balcão), senha forte apenas para admin.
- Log de auditoria: quem cancelou, quem deu desconto, quem reabriu comanda, quem alterou preço — com data/hora.

---

## 6. FUNÇÕES INTELIGENTES (diferencial obrigatório)

Implemente todas com **lógica determinística e explicável** rodando local — sem depender de IA externa ou internet. Cada sugestão deve mostrar o porquê e ser sempre recusável pelo operador.

1. **Tempo de preparo dinâmico.** Estime a entrega de cada pedido a partir da fila real do forno, do tamanho e quantidade de pizzas e da média histórica daquele dia/horário — não um número fixo. Recalcule a cada mudança de fila.
2. **Agrupamento inteligente de fornada.** Sugira assar juntas pizzas do mesmo tamanho e tempo de forno que estejam na fila, respeitando a ordem de chegada com tolerância de ⟨5⟩ minutos, para não penalizar quem chegou antes.
3. **Sugestão de upsell contextual.** Ao fechar o pedido, sugira bebida, borda recheada ou sobremesa com base no que costuma sair junto (regra de co-ocorrência calculada sobre o histórico local). Discreto, uma linha, nunca bloqueante.
4. **"O de sempre".** Ao identificar o cliente pelo telefone, ofereça em um clique o pedido mais frequente dele, já montado.
5. **Detecção de pedido duplicado.** Alerte se o mesmo cliente/mesa lançar pedido idêntico em menos de ⟨3⟩ minutos — erro comum de operação.
6. **Previsão de demanda e pré-produção.** Com base no histórico por dia da semana, clima do calendário (feriado, jogo, véspera) marcado manualmente, sugira quantas massas abrir e quais insumos separar antes do pico.
7. **Alerta de comanda esquecida.** Sinalize comanda aberta sem novo lançamento há mais de ⟨40⟩ minutos, ou pedido pronto não retirado há mais de ⟨10⟩ minutos.
8. **Detecção de anomalia operacional.** Sinalize desvio de padrão em cancelamentos, descontos, sangrias ou reaberturas de comanda por operador.
9. **Roteirização simples de entrega.** Ordene a fila de entregas agrupando por bairro e sugira a sequência de saída; se houver coordenadas, use vizinho mais próximo.
10. **Sugestão de preço de combo.** Aponte combinações vendidas juntas com frequência que ainda não viraram combo, com a margem estimada.
11. **Autocompletar e correção de digitação** em toda busca (distância de Levenshtein + normalização de acentos).
12. **Reimpressão inteligente.** Se a impressão da cozinha falhar, o sistema tenta de novo, alerta no caixa, e se persistir manda o pedido para a TV com marca "NÃO IMPRESSO" — nunca perde o pedido silenciosamente.

---

## 7. INTEGRAÇÕES DE HARDWARE

### 7.1 Impressora local — obrigatório
- Suporte simultâneo a **múltiplas impressoras** com papéis de destino distintos: **Cozinha**, **Bar**, **Caixa/Cliente**, **Entrega**.
- Conexões suportadas:
  - **USB** (Windows raw / porta compartilhada)
  - **Rede Wi-Fi / Ethernet** — socket TCP **porta 9100 (RAW/JetDirect)**
  - **Bluetooth** — perfil SPP/RFCOMM, impressoras térmicas portáteis
  - **Serial** (COM) para modelos antigos
- **ESC/POS nativo**: negrito, tamanho duplo, alinhamento, separadores, **corte automático (guilhotina)**, **pulso de gaveta**, **QR code** (Pix) e código de barras.
- Suporte a bobina **58 mm e 80 mm**, com layout que se adapta à largura em colunas.
- **Fila de impressão persistente**: cada job vai para o SQLite antes de ir para a impressora, com retry exponencial (3 tentativas), status e reimpressão manual pelo caixa. Nada é perdido se a impressora estiver sem papel ou desligada.
- **Teste de impressão** por impressora na tela de configurações.
- Layouts a entregar prontos:
  - **Via da cozinha** — grande, sem preços, um item por bloco, observações destacadas em negrito e caixa alta, número da comanda gigante no topo.
  - **Via do cliente / conta** — itens, subtotal, taxa de serviço, desconto, total, forma de pagamento, QR Pix.
  - **Via do entregador** — endereço completo, referência, telefone, valor a receber e troco para quanto.

### 7.2 TV
- Detectar segunda tela pela API `screen` do Electron e abrir o painel automaticamente nela, em tela cheia, sem barra de janela.
- Suporte a **TV via HDMI** (segunda tela) **e a Smart TV pela rede**: o painel é uma URL (`http://⟨ip-do-caixa⟩:⟨porta⟩/display`) que abre no navegador da TV, em qualquer tablet ou notebook.
- **Reconexão automática** por WebSocket com backoff; enquanto offline, mostra faixa vermelha "SEM CONEXÃO COM O CAIXA" e mantém o último estado na tela.
- Configuração por tela: qual estação exibir, tamanho da fonte, tema claro/escuro, ligar/desligar som.
- Modo quiosque: sem barra de rolagem, sem cursor, sem sleep de tela.

### 7.3 Wi-Fi / rede local
- Servidor HTTP + WebSocket local ouvindo em `0.0.0.0` na porta ⟨8420⟩.
- **Descoberta automática via mDNS/Bonjour** (`_castelinho._tcp`): os clientes acham o caixa sozinhos, sem digitar IP.
- Tela de configuração mostrando IP local, porta, **QR code para conectar tablets** e status de cada cliente conectado.
- Descoberta de impressoras de rede: varredura da sub-rede na porta 9100 + mDNS, listando o que encontrar.
- **Modo cliente**: outra instância do app entra como terminal de garçom ou segundo caixa.
- Segurança: token pareado por dispositivo, servidor restrito à rede local, sem exposição para a internet.

### 7.4 Bluetooth
- Tela de **pareamento e gerenciamento** de dispositivos Bluetooth com scan, pareamento, teste e remoção.
- Dispositivos suportados:
  - Impressora térmica portátil (SPP/RFCOMM) — para entregador ou balcão
  - Leitor de código de barras BT (modo HID)
  - Balança BT para porções vendidas por peso (opcional)
  - Campainha/pager de chamada de cliente (opcional)
- **Reconexão automática** ao iniciar o app e após queda; indicador de status em cada dispositivo na barra do sistema.
- Fallback explícito: se o BT falhar, o job vai para a impressora de rede configurada como reserva e o operador é avisado.

---

## 8. MODELO DE DADOS (SQLite)

Crie as migrations com pelo menos estas tabelas:

`usuarios`, `perfis`, `permissoes`, `clientes`, `enderecos`, `bairros_taxa`,
`categorias`, `produtos`, `tamanhos`, `produto_preco` (produto × tamanho),
`sabores`, `bordas`, `adicionais`, `combos`, `combo_itens`,
`insumos`, `ficha_tecnica`, `movimento_estoque`,
`mesas`, `comandas`, `comanda_itens`, `item_sabores`, `item_adicionais`, `item_observacoes`,
`pagamentos`, `caixa_sessoes`, `caixa_movimentos`,
`entregas`, `entregadores`,
`fila_impressao`, `impressoras`, `dispositivos_bluetooth`, `terminais`,
`eventos` (append-only: tipo, payload JSON, usuário, timestamp),
`auditoria`, `configuracoes`.

**Regras:** valores monetários em **centavos (INTEGER)**, nunca float. Timestamps em ISO-8601 com fuso. Soft delete (`deleted_at`) em cadastros. Índices em `comandas.status`, `comanda_itens.status`, `clientes.telefone` e `eventos.created_at`.

---

## 9. UX / UI

- **Otimizada para velocidade em horário de pico** — o operador não pode pensar. Fluxo de "novo pedido → impresso na cozinha" em menos de 20 segundos.
- Alvos de toque de no mínimo 48 px; funciona com mouse e com tela sensível ao toque.
- Atalhos de teclado documentados e visíveis: `F1` novo pedido, `F2` buscar produto, `F3` mesas, `F4` fechar conta, `F5` imprimir, `ESC` cancelar.
- Tema **claro e escuro**; a TV usa tema escuro de alto contraste por padrão.
- Interface inteiramente em **português do Brasil**, moeda `R$`, datas `dd/MM/yyyy`, `Intl.NumberFormat('pt-BR')`.
- Feedback imediato: toda ação confirma visualmente em menos de 100 ms; operação lenta mostra estado de carregamento.
- **Confirmação obrigatória** apenas em ações destrutivas (cancelar item, excluir comanda, fechar caixa).
- Erros em linguagem humana, com o que fazer a seguir — nunca stack trace na cara do operador.

---

## 10. REQUISITOS NÃO FUNCIONAIS

- **Offline-first**: nenhuma função essencial depende de internet.
- **Backup automático** do SQLite a cada ⟨30⟩ minutos e no fechamento do caixa, para pasta local e pasta de rede/pendrive configurável; manter ⟨14⟩ dias de retenção.
- **Recuperação de falha**: ao reabrir após queda de energia, restaurar todas as comandas abertas exatamente como estavam, com aviso do que aconteceu.
- Inicialização completa em menos de 5 segundos em máquina modesta (⟨i3 / 8 GB SSD⟩).
- Suportar ⟨200⟩ comandas/dia e ⟨5⟩ terminais simultâneos sem degradação perceptível.
- Logs rotativos em disco com nível configurável, e tela "Diagnóstico" listando status de impressoras, Bluetooth, rede, clientes conectados e últimos erros.
- Instalador `.exe` assinado (ou com instruções claras para assinar), com atalho na área de trabalho e opção de iniciar com o Windows.

---

## 11. ENTREGÁVEIS

1. Repositório completo, organizado conforme a seção 4, com todo o código funcionando.
2. `README.md` com instalação, execução em desenvolvimento, build do instalador e configuração de impressoras/TV/Bluetooth.
3. **Seed de dados realista**: cardápio de pizzaria com ⟨40⟩ sabores salgados, ⟨10⟩ doces, tamanhos, bordas, bebidas, preços plausíveis, ⟨10⟩ mesas e ⟨20⟩ clientes de exemplo — para o sistema abrir já utilizável.
4. Testes: unitários cobrindo todas as regras de `packages/core` (preço meio a meio, taxas, divisão de conta, fila do forno) e E2E dos fluxos: abrir mesa → lançar pizza meio a meio → imprimir cozinha → marcar pronto na TV → fechar com pagamento dividido.
5. `docs/MANUAL-OPERACAO.md` — manual curto e ilustrado para o funcionário do balcão.
6. `docs/HARDWARE.md` — modelos de impressora testados, como parear Bluetooth, como configurar a TV.
7. Script de simulação que gera ⟨300⟩ pedidos históricos, para as funções inteligentes e os relatórios já terem base de dados no primeiro uso.

---

## 12. CRITÉRIOS DE ACEITE

O sistema só está pronto quando, com o app instalado numa máquina limpa:

- [ ] Abro uma mesa, lanço uma pizza grande **meio calabresa / meio portuguesa com borda de catupiry e sem cebola**, e o preço sai correto pela política configurada.
- [ ] O pedido imprime na impressora da cozinha em até 3 segundos, com a observação destacada.
- [ ] O mesmo pedido aparece na TV em tempo real, com tempo estimado calculado pela fila do forno.
- [ ] Marco como pronto na TV e o caixa reflete a mudança na hora.
- [ ] Fecho a conta com pagamento dividido entre dinheiro e Pix, com taxa de serviço recusada, e o cupom sai com QR code.
- [ ] Desligo a impressora, lanço um pedido, e o sistema alerta, mantém o job na fila e reimprime quando ela volta.
- [ ] Puxo o cabo de rede do tablet: ele avisa, e reconecta sozinho ao voltar.
- [ ] Mato o processo no meio do expediente: ao reabrir, todas as comandas abertas estão intactas.
- [ ] Um pedido de delivery imprime a via do entregador com endereço e troco.
- [ ] O fechamento do dia bate: soma dos pagamentos = total das comandas fechadas.

---

## 13. ORDEM DE IMPLEMENTAÇÃO

Trabalhe em fases, entregando cada uma funcionando antes de seguir. Ao fim de cada fase, rode os testes e me mostre o que dá para usar.

1. **Fundação** — monorepo, Electron + React + Vite, SQLite, migrations, seed do cardápio, login por PIN.
2. **Núcleo de pedido** — `packages/core` com regras de preço e comanda + testes; tela de lançamento e mapa de mesas.
3. **Impressão** — ESC/POS, fila persistente, layouts de cozinha/cliente/entregador, USB e rede.
4. **Tempo real e TV** — servidor WebSocket, app de display, KDS e painel de senhas, reconexão.
5. **Caixa** — pagamentos, divisão de conta, troco, abertura/fechamento de caixa, gaveta.
6. **Delivery** — endereços, taxa por bairro, fila de entregas, romaneio.
7. **Bluetooth e descoberta de rede** — pareamento, impressora BT, mDNS, tela de diagnóstico.
8. **Funções inteligentes** — as 12 da seção 6, cada uma com teste próprio.
9. **Relatórios e estoque** — fechamento, ranking, curva ABC, ficha técnica, alertas.
10. **Empacotamento** — instalador, backup automático, manual de operação, testes E2E.

---

## 14. COMO VOCÊ DEVE TRABALHAR

- Antes de codar, apresente o plano da fase atual e aguarde meu aval.
- Não deixe `TODO`, função vazia ou dado mockado em caminho de produção.
- Comente apenas o que não é óbvio — principalmente as regras de negócio da pizzaria e os bytes de comando ESC/POS.
- Trate erro de hardware como cenário normal, não como exceção: impressora sem papel, Bluetooth fora de alcance e queda de rede acontecem todo dia.
- Se alguma regra de negócio estiver ambígua (política de preço meio a meio, cobrança de adicional, taxa de serviço), **pergunte antes de assumir** — errar preço é erro que custa dinheiro.
- Ao terminar cada fase, informe o que ficou pronto, o que falta e como eu testo na prática.
