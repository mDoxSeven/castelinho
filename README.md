# Castelinho PDV

Atualização atual: [0.4.10 — refrigerante de cortesia por pizza](docs/ATUALIZACAO-0.4.10.md).

## Atualização 0.3.2

Endereço na nota da cozinha somente para pedidos de entrega. Veja [as mudanças e a instalação](docs/ATUALIZACAO-0.3.2.md).

## Atualização 0.3.1

Comprovante do delivery com endereço na mesma via da logo, valores e Pix; nota do entregador com valor destacado e QR Code Pix. Veja [as mudanças e a instalação](docs/ATUALIZACAO-0.3.1.md).

[Documentação](docs/README.md) · [Instalação e dúvidas](docs/MANUAL-INSTALACAO-E-DUVIDAS.html) · [Manual de operação](docs/MANUAL-OPERACAO.md) · [Hardware](docs/HARDWARE.md) · [Como contribuir](CONTRIBUTING.md) · [Segurança](SECURITY.md)

Sistema de comandas e pedidos da Pizzaria Castelinho — desktop, 100% local (offline-first), com integração em rede local para TV (cozinha/senhas), tablets e impressoras.

> **Status atual: Fase 10 — Empacotamento (concluída).** Todas as 10 fases do roteiro foram implementadas: comandas e pizza meio a meio, caixa completo, impressão ESC/POS, QR de mesa e delivery, Bluetooth/rede local, as 12 funções inteligentes da seção 6, relatórios + estoque com ficha técnica, e o instalador `.exe`. Simplificado para operação solo (um admin cuidando de tudo) — as decisões de escopo ficam registradas mais abaixo.

**Comandas e pedido:** login por PIN, mapa de mesas interativo, pizza meio a meio (até 4 sabores, borda, adicionais, observações), produtos de catálogo, cancelamento de item com motivo, cadastro/edição/exclusão lógica de cardápio (categorias, sabores, produtos, bordas, adicionais, tamanhos) e "indisponível hoje" com um toque.

**Caixa e pagamento:** abertura/sangria/suprimento/fechamento com conferência cega, múltiplas formas de pagamento com validação de soma e troco, desconto e taxa de serviço configuráveis, divisão entre pessoas, recibo com QR Pix (BR Code offline) e pulso de gaveta.

**Impressão e rede:** ESC/POS por rede (varredura de sub-rede + mDNS) ou Bluetooth/serial (via porta COM pareada no Windows), fila persistente com retry automático, painel de TV (KDS + senhas), tela de Diagnóstico com status de impressoras/rede/clientes conectados/últimos erros.

**QR de mesa e delivery:** ficha de mesa com QR (IP fixado na primeira impressão, sem trocar em reimpressões), cliente monta o próprio pedido e chama o garçom pelo celular — tudo pendente até o caixa aceitar/recusar; delivery simplificado com endereço/taxa por bairro "congelada" no pedido.

**Funções inteligentes (seção 6):** busca com tolerância a erro de digitação, sugestão de forno por tamanho/fila, alerta de comanda esquecida/item parado, upsell contextual, "o de sempre" do cliente, detecção de pedido duplicado, previsão de demanda por dia da semana, detecção de anomalia operacional (cancelamentos/descontos/sangrias fora do padrão), roteirização simples de entrega, sugestão de combo, notificação de garçom chamado e reimpressão quando a cozinha não confirma.

**Relatórios e estoque (Fase 9):** fechamento do dia, ranking de sabores, curva ABC de produtos, mapa de calor de movimento, tempo médio de preparo com SLA, cancelamentos/descontos por operador, exportação CSV/PDF — mais **estoque com ficha técnica**: cadastro de insumos, consumo por venda baixado automaticamente (e estornado no cancelamento), e alerta de estoque baixo/prestes a acabar considerando o ritmo de venda do dia.

**Gestão de estoque e resultado:** bebidas cadastradas no cardápio são vinculadas automaticamente ao estoque (uma unidade baixada por venda), com entrada de mercadoria, custo médio, histórico datado e relatório separado de bebidas. O relatório financeiro reúne vendas, custo das mercadorias vendidas, lucro bruto/líquido, margens e lucro médio por comanda; pagamentos e descontos de funcionários podem ser lançados por competência e entram no resultado líquido.

**Empacotamento (Fase 10):** backup automático (ao abrir, a cada 30 min e no fechamento de caixa, com pasta secundária opcional em rede/pendrive), logs rotativos com nível configurável, opção de iniciar com o Windows, instalador `.exe` via `electron-builder`/NSIS e script de simulação de pedidos históricos pra a base já vir com dados no primeiro uso.

## Atualização 0.3.0

Relatório diário detalhado por tamanho e produto, correções do terminal do garçom em celulares HTTP, aviso de novos pedidos no computador e liberação de mesa sem apagar consumo. Veja [o que mudou e como atualizar](docs/ATUALIZACAO-0.3.0.md).

## Painéis web (TV, tablet e celular)

Depois de `npm run build` (ou `npm run dev`, que já builda o display), abra num navegador — do próprio PC, tablet ou Smart TV na mesma rede:

- `http://localhost:8420/display/?tela=kds` — fila da cozinha, clique num item pra avançar o status.
- `http://localhost:8420/display/?tela=senhas` — painel "pronto para retirar", com som quando uma comanda fica pronta.
- `http://localhost:8420/display/?tela=garcom` — terminal do garçom para tablet, protegido por PIN.
- `http://localhost:8420/display/` sem `?tela=` mostra um menu pra escolher.

Troque `localhost` pelo IP do computador do caixa quando abrir de outro aparelho na rede.

## Estrutura do monorepo

```
castelinho/
├─ apps/desktop/     # Electron (main/preload/renderer React) — o app do caixa
├─ apps/display/     # KDS, senhas, QR do cliente e terminal web do garçom
├─ packages/shared/  # Tipos, zod, moeda (R$), hash de PIN — sem dependência de Electron/React
├─ packages/core/    # Regras de negócio puras (preço, comanda, caixa, funções inteligentes) — sem SQL
├─ packages/db/      # SQLite (better-sqlite3), migrations versionadas, seed, repositórios
├─ packages/printing/# Montagem e envio de ESC/POS (rede/serial), descoberta de impressora
├─ packages/realtime/# WebSocket entre caixa, TV e QR de mesa/cliente
├─ docs/             # Manuais, apresentação e escopo funcional
├─ scripts/          # Automação de apresentação e tarefas auxiliares
└─ .github/          # Dependabot e modelos de contribuição
```

## Pré-requisitos

- Node.js 20+ (testado com Node 24)
- Windows 10/11 (alvo principal)
- **Antivírus/Windows Defender:** adicione uma exclusão de proteção em tempo real para a pasta do projeto (ou pelo menos para `node_modules`) *antes* de instalar. Proteção em tempo real ativa foi observada removendo arquivos de dentro de `node_modules` segundos depois do `npm install` terminar com sucesso (afeta principalmente pacotes com binários, como `electron` e `better-sqlite3`), causando erros aleatórios e não determinísticos do tipo "module not found". Configurações do Windows → Privacidade e segurança → Segurança do Windows → Proteção contra vírus e ameaças → Gerenciar configurações → Adicionar ou remover exclusões.

## Instalação

```powershell
npm install
npm run setup
```

`npm install` roda com `ignore-scripts=true` (ver `.npmrc`) — necessário porque o Node do sistema costuma ser mais novo que os binários pré-compilados disponíveis para módulos nativos, e a compilação local do `better-sqlite3` falha nesta máquina (o `node-gyp` embarcado não reconhece a versão do Visual Studio Build Tools instalada). `npm run setup` builda `packages/shared`/`packages/db`, baixa os binários do Electron/esbuild (que normalmente vêm de um `postinstall`, pulado acima) e recompila o `better-sqlite3` para o ABI do Electron.

### Nota técnica: por que o Electron está fixado em `36.9.5`

O `better-sqlite3` só tem binário pré-compilado publicado até a ABI 135 do Electron (versão 36.x). Versões mais novas (testamos 43.3.0, a mais recente) exigem compilar do zero, o que falha nesta máquina pelo mesmo motivo do `node-gyp` acima. Por isso o Electron está fixado (sem `^`) em `apps/desktop/package.json`. Se atualizar essa versão, confira antes se há prebuild publicado: `node -e "console.log(require('node-abi').getAbi('SUA_VERSAO','electron'))"` e compare com os assets em `https://github.com/WiseLibs/better-sqlite3/releases`.

### Nota técnica: `ELECTRON_RUN_AS_NODE`

Se sua máquina tiver a variável de ambiente `ELECTRON_RUN_AS_NODE=1` fixada (verifique com `[Environment]::GetEnvironmentVariable("ELECTRON_RUN_AS_NODE","User")` no PowerShell), o Electron roda como um processo Node comum em vez de abrir a janela — e ele checa apenas se a variável *existe*, não seu valor, então defini-la como vazia não resolve, é preciso removê-la de fato. Por isso `npm run dev`, `npm run start` e `npm run test:e2e` (em `apps/desktop`) passam por `scripts/with-electron-gui-env.js`, que remove a variável só para o processo do Electron, sem mexer na configuração global do seu usuário.

Já os testes de `packages/db` fazem o oposto de propósito: usam `cross-env ELECTRON_RUN_AS_NODE=1 electron ...` para rodar o Vitest através do binário do Electron (mesmo ABI do `better-sqlite3` compilado), sem precisar de um segundo binário compilado para o Node do sistema.

## Rodando em desenvolvimento

```powershell
npm run dev
```

Abre a janela do Electron com hot-reload do renderer. Na primeira execução, o banco SQLite é criado em `%APPDATA%\Castelinho PDV\castelinho.db`, migrations são aplicadas e o catálogo de exemplo é semeado automaticamente (idempotente — só roda se a tabela `usuarios` estiver vazia).

### Primeiro acesso e equipe

O PDV solicita um PIN pessoal de seis dígitos ao entrar com uma conta de demonstração.
No menu **Equipe**, um administrador pode cadastrar operadores, redefinir PINs e
desativar contas de exemplo que não serão usadas. Garçom e cozinha entram pelo
navegador com o PIN pessoal. Após atualizar uma instalação antiga, reimprima as
fichas das mesas para usar os QR codes assinados.

| Perfil | PIN |
|---|---|
| Administrador | `1010` |
| Gerente | `2020` |
| Caixa | `3030` |
| Garçom | `4040` |
| Cozinha | `5050` |
| Entregador | `6060` |

## Testes

```powershell
npm test          # Vitest: packages/shared, core, printing, realtime e db
npm run build      # build de produção (necessário antes do E2E)
npm run test:e2e   # Playwright: login, caixa → pedido → fechar conta, backup/restaurar, QR de mesa, pedido via QR, delivery e diagnóstico (apps/desktop)
```

## Build de produção

```powershell
npm run build
```

Gera `apps/desktop/out/` (main, preload, renderer buildados).

## Instalador (.exe)

```powershell
cd apps/desktop
npm run dist        # builda e gera o instalador NSIS em apps/desktop/dist/
npm run dist:dir    # só a pasta descompactada (dist/win-unpacked/), mais rápido pra testar
```

Gera `Castelinho-PDV-Instalador-<versão>-x64.exe` — instalador NSIS com atalho na
área de trabalho, entrada no menu Iniciar e opção de escolher a pasta de
instalação. O pacote inclui também o display web usado pelo KDS, painel de
senhas, QR de mesa e tablet do garçom. Ele sai **sem assinatura digital** (nenhum certificado de code
signing está configurado neste repositório); o Windows/SmartScreen vai
avisar "editor desconhecido" ao instalar, o que é esperado. Pra assinar de
verdade antes de distribuir:

1. Obtenha um certificado de code signing (EV ou OV, de uma CA como
   DigiCert/Sectigo) e exporte como `.pfx`.
2. Defina as variáveis de ambiente `CSC_LINK` (caminho do `.pfx`, ou uma
   URL) e `CSC_KEY_PASSWORD` (senha do certificado) antes de rodar
   `npm run dist` — o `electron-builder` assina automaticamente quando
   essas variáveis existem.

### Decisões de empacotamento registradas

- **`asar: false`**: o monorepo usa workspaces do npm, e os pacotes
  `@castelinho/*` chegam em `node_modules` como *symlinks* — o
  empacotador de asar do `electron-builder` não navega symlinks
  corretamente nessa configuração. Empacotar sem asar (arquivos soltos em
  `resources/app/`) contorna o problema; o app funciona igual, só perde a
  leve ofuscação/velocidade de abrir um único arquivo `.asar`.
- **`npmRebuild: false`**: o `electron-builder` tentaria recompilar todos
  os módulos nativos (incluindo `@serialport/bindings-cpp`) na hora de
  empacotar, o que falha nesta máquina sem Visual Studio Build Tools (o
  mesmo problema documentado abaixo pro `better-sqlite3`). Como o `npm run
  setup` já deixa `better-sqlite3` recompilado pro ABI certo do Electron,
  o empacotador só precisa copiar o que já está em `node_modules`.
- **`signAndEditExecutable: false`**: o passo de gravar ícone/versão no
  `.exe` (via `rcedit`) baixa uma ferramenta auxiliar (`winCodeSign`) que
  contém *symlinks* — extraí-los no Windows exige Modo de Desenvolvedor
  habilitado ou privilégio de administrador. Desligar esse passo evita a
  dependência; o instalador funciona normalmente, só o `.exe` fica sem
  ícone/metadados customizados embutidos nele mesmo (o atalho criado pelo
  instalador usa o ícone certo normalmente).

## Decisões de negócio registradas (Fase 1)

Ficam gravadas na tabela `configuracoes` e usadas pelas regras de preço em `packages/core`:

- **Preço de pizza meio a meio / múltiplos sabores:** proporcional à fração de cada sabor.
- **Cobrança de borda/adicional em pizza com múltiplos sabores:** por pizza (valor único).
- **Taxa de serviço:** 10%, perguntada no fechamento (não cobrada automaticamente).

### Fase 6 — escopo de delivery

O escopo original previa fila de entregas com status (aguardando → em rota → entregue), atribuição a um
entregador com login próprio, agrupamento por proximidade, romaneio impresso e fechamento de caixa
separado do entregador. Isso conflita com a simplificação pedida no início do projeto (só o admin operando
tudo, sem outros perfis logados). Optou-se pela versão simplificada: endereço do cliente (com complemento e
referência) + taxa por bairro editável + notinha impressa pro entregador — sem fila de status, sem login de
entregador, sem caixa separado.

### Fase 7 — escopo de Bluetooth e modo cliente

Bluetooth clássico (SPP/RFCOMM) não tem uma stack confiável e mantida em Node.js no Windows sem dependências
nativas pesadas e frágeis. Como o Windows já pareia impressoras térmicas Bluetooth como uma porta COM
virtual, o Castelinho usa esse mecanismo: o pareamento em si acontece no Bluetooth do Windows (uma vez), e o
app só lista as portas COM disponíveis e fala com a porta escolhida — o mesmo caminho cobre impressoras
seriais antigas (seção 7.1) sem precisar de dois mecanismos diferentes. Não há tela de "scan e pareamento"
dentro do app.

O terminal de garçom funciona no navegador do tablet, ligado à máquina principal pela rede local. O garçom
entra com PIN, abre ou retoma mesas, monta pizzas/produtos, consulta a comanda e envia novas rodadas direto
à cozinha. Cada lançamento registra o funcionário responsável, baixa o estoque e imprime somente os itens
novos; falhas de impressão entram na fila automática. Um segundo caixa desktop completo continua fora do escopo.

## Dados de exemplo (seed)

Cardápio fictício, mas plausível, para o sistema abrir já utilizável: 40 sabores salgados + 10 doces (com preço por tamanho: broto/média/grande/família), calzones, esfihas, porções, bebidas, sobremesas, 4 bordas, 6 adicionais, 10 mesas e 20 clientes de exemplo. Tudo editável depois pelas telas de cadastro. Roda sozinho e é idempotente — só semeia se a tabela `usuarios` estiver vazia.

## Simulação de pedidos históricos

```powershell
npm run simular:pedidos                          # 300 pedidos (padrão), últimos 60 dias
cd packages/db; npm run simular -- --n=100       # quantidade customizada (rodando direto no pacote)
```

Gera pedidos direto no banco (sem passar pela UI) espalhados nos últimos
60 dias, com pizza meio a meio, produtos, cancelamentos e descontos
ocasionais — pra ranking, curva ABC, mapa de calor, tempo de preparo,
previsão de demanda, combos e upsell já terem base de dados reais no
primeiro uso, em vez de abrirem vazios. Escreve no banco real
(`%APPDATA%\Castelinho PDV\castelinho.db`); use `--db=CAMINHO` pra apontar
pra outro arquivo (por exemplo, um banco de testes). Veja
`packages/db/scripts/simular-pedidos.js`.

## Documentação adicional

- [`docs/MANUAL-OPERACAO.md`](docs/MANUAL-OPERACAO.md) — guia curto do dia a dia pro balcão (abrir mesa, lançar pedido, fechar conta, caixa, backup...).
- [`docs/HARDWARE.md`](docs/HARDWARE.md) — impressoras ESC/POS compatíveis, como parear Bluetooth e como configurar a TV.
- [`docs/APRESENTACAO-TEXTUAL.md`](docs/APRESENTACAO-TEXTUAL.md) — apresentação funcional e técnica detalhada.
- [`docs/ESCOPO-ORIGINAL.md`](docs/ESCOPO-ORIGINAL.md) — requisitos que orientaram a construção do sistema.

## Licença

Este repositório ainda não possui uma licença de código aberto. O código está
visível publicamente para avaliação e colaboração, mas a reutilização,
distribuição ou criação de trabalhos derivados exige autorização do titular até
que uma licença seja definida.
