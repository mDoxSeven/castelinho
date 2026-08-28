from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_SHAPE
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.util import Inches, Pt


ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "docs" / "APRESENTACAO-CASTELINHO-PDV.pptx"
LOGO = ROOT / "apps" / "desktop" / "src" / "renderer" / "public" / "logo-castelinho.png"
SCREENSHOT = ROOT / "apps" / "desktop" / "e2e" / "_debug-1-cardapio.png"

RED = RGBColor(222, 35, 43)
DARK_RED = RGBColor(150, 23, 29)
GREEN = RGBColor(45, 151, 74)
CREAM = RGBColor(250, 247, 242)
INK = RGBColor(42, 42, 42)
MUTED = RGBColor(100, 100, 100)
WHITE = RGBColor(255, 255, 255)
PALE_RED = RGBColor(255, 236, 237)
PALE_GREEN = RGBColor(232, 247, 237)
GOLD = RGBColor(241, 177, 55)


def set_background(slide, color=CREAM):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def add_text(slide, text, x, y, w, h, size=20, color=INK, bold=False,
             align=PP_ALIGN.LEFT, font="Aptos", valign=MSO_ANCHOR.TOP):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    frame = box.text_frame
    frame.clear()
    frame.word_wrap = True
    frame.vertical_anchor = valign
    p = frame.paragraphs[0]
    p.text = text
    p.alignment = align
    p.font.name = font
    p.font.size = Pt(size)
    p.font.bold = bold
    p.font.color.rgb = color
    return box


def add_header(slide, title, number=None, subtitle=None):
    slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, 0, 0, Inches(13.333), Inches(0.22)).fill.solid()
    slide.shapes[-1].fill.fore_color.rgb = RED
    slide.shapes[-1].line.fill.background()
    if number is not None:
        add_text(slide, f"{number:02d}", 0.55, 0.42, 0.7, 0.42, 15, RED, True)
    add_text(slide, title, 1.25 if number is not None else 0.62, 0.38, 11.5, 0.55, 28, INK, True)
    if subtitle:
        add_text(slide, subtitle, 1.25 if number is not None else 0.62, 0.93, 11.2, 0.38, 11, MUTED)


def add_footer(slide):
    slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0.6), Inches(7.15), Inches(12.1), Inches(0.02)).fill.solid()
    slide.shapes[-1].fill.fore_color.rgb = RGBColor(220, 215, 208)
    slide.shapes[-1].line.fill.background()
    add_text(slide, "CASTELINHO PDV  •  VISÃO DO PROJETO  •  19 AGO 2026", 0.62, 7.2, 7.6, 0.2, 8, MUTED)


def bullet_slide(prs, title, bullets, number, subtitle=None, accent=RED):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_background(slide)
    add_header(slide, title, number, subtitle)
    y = 1.48
    for heading, body in bullets:
        slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(0.72), Inches(y), Inches(0.16), Inches(0.62)).fill.solid()
        slide.shapes[-1].fill.fore_color.rgb = accent
        slide.shapes[-1].line.fill.background()
        add_text(slide, heading, 1.08, y - 0.02, 3.25, 0.34, 17, INK, True)
        add_text(slide, body, 4.15, y - 0.01, 8.25, 0.68, 14, MUTED)
        y += 0.88
    add_footer(slide)
    return slide


def card(slide, x, y, w, h, title, body, color=WHITE, accent=RED, value=None):
    shape = slide.shapes.add_shape(MSO_SHAPE.ROUNDED_RECTANGLE, Inches(x), Inches(y), Inches(w), Inches(h))
    shape.fill.solid()
    shape.fill.fore_color.rgb = color
    shape.line.color.rgb = RGBColor(225, 220, 214)
    shape.line.width = Pt(1)
    slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(x), Inches(y), Inches(0.08), Inches(h)).fill.solid()
    slide.shapes[-1].fill.fore_color.rgb = accent
    slide.shapes[-1].line.fill.background()
    if value:
        add_text(slide, value, x + 0.25, y + 0.17, w - 0.4, 0.55, 27, accent, True)
        add_text(slide, title, x + 0.25, y + 0.78, w - 0.4, 0.35, 13, INK, True)
        add_text(slide, body, x + 0.25, y + 1.15, w - 0.4, h - 1.3, 11, MUTED)
    else:
        add_text(slide, title, x + 0.25, y + 0.2, w - 0.4, 0.4, 16, INK, True)
        add_text(slide, body, x + 0.25, y + 0.72, w - 0.4, h - 0.9, 12, MUTED)


def architecture_slide(prs, number):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_background(slide)
    add_header(slide, "Arquitetura: uma operação local, vários pontos de contato", number)
    nodes = [
        (0.7, 1.55, 2.25, 1.0, "CAIXA", "Electron + React", RED),
        (0.7, 3.0, 2.25, 1.0, "TV / TABLET", "Display web", GOLD),
        (0.7, 4.45, 2.25, 1.0, "CELULAR", "QR da mesa", GREEN),
        (5.0, 2.15, 3.15, 2.55, "NÚCLEO LOCAL", "IPC controlado\nFastify REST • WebSocket\nRegras de negócio puras", DARK_RED),
        (10.1, 1.55, 2.3, 1.0, "SQLITE", "dados + auditoria", GREEN),
        (10.1, 3.0, 2.3, 1.0, "IMPRESSORAS", "rede 9100 / COM", RED),
        (10.1, 4.45, 2.3, 1.0, "BACKUPS", "local + secundário", GOLD),
    ]
    for x, y, w, h, title, body, accent in nodes:
        card(slide, x, y, w, h, title, body, WHITE, accent)
    for y in (2.02, 3.47, 4.92):
        add_text(slide, "→", 3.3, y, 0.8, 0.4, 25, RED, True, PP_ALIGN.CENTER)
        add_text(slide, "→", 8.75, y, 0.8, 0.4, 25, RED, True, PP_ALIGN.CENTER)
    add_text(slide, "Sem nuvem obrigatória • a LAN integra a operação • o banco permanece no caixa", 2.1, 6.25, 9.2, 0.45, 16, INK, True, PP_ALIGN.CENTER)
    add_footer(slide)


def journey_slide(prs, number):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_background(slide)
    add_header(slide, "Jornada ponta a ponta", number, "Do acesso ao aprendizado operacional")
    steps = [
        ("01", "PIN", "sessão do operador"), ("02", "COMANDA", "mesa • balcão • retirada • delivery"),
        ("03", "PEDIDO", "pizza até 4 sabores"), ("04", "COZINHA", "impressão + KDS"),
        ("05", "ESTOQUE", "baixa pela ficha técnica"), ("06", "PAGAMENTO", "múltiplas formas"),
        ("07", "GESTÃO", "relatórios + alertas"),
    ]
    x = 0.48
    for idx, (num, title, body) in enumerate(steps):
        color = RED if idx < 4 else GREEN
        slide.shapes.add_shape(MSO_SHAPE.OVAL, Inches(x), Inches(2.0), Inches(1.05), Inches(1.05)).fill.solid()
        slide.shapes[-1].fill.fore_color.rgb = color
        slide.shapes[-1].line.fill.background()
        add_text(slide, num, x, 2.28, 1.05, 0.35, 18, WHITE, True, PP_ALIGN.CENTER)
        add_text(slide, title, x - 0.12, 3.25, 1.3, 0.35, 12, INK, True, PP_ALIGN.CENTER)
        add_text(slide, body, x - 0.23, 3.67, 1.55, 0.85, 10, MUTED, False, PP_ALIGN.CENTER)
        if idx < len(steps) - 1:
            add_text(slide, "→", x + 1.12, 2.31, 0.55, 0.3, 20, MUTED, True, PP_ALIGN.CENTER)
        x += 1.8
    add_text(slide, "Cada transição relevante deixa estado persistido, evento e/ou trilha de auditoria.", 1.25, 5.45, 10.8, 0.55, 18, DARK_RED, True, PP_ALIGN.CENTER)
    add_footer(slide)


def metrics_slide(prs, number):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_background(slide)
    add_header(slide, "Dimensão e evidências", number, "Métricas observadas diretamente no repositório")
    metrics = [
        (0.8, 1.55, "27,7 mil", "linhas TS/TSX", "271 arquivos-fonte"),
        (4.45, 1.55, "14", "telas React", "desktop + display"),
        (8.1, 1.55, "101", "operações IPC", "API controlada do renderer"),
        (0.8, 4.0, "34", "tabelas finais", "13 migrações versionadas"),
        (4.45, 4.0, "443", "testes aprovados", "unitários + integração"),
        (8.1, 4.0, "10", "cenários E2E", "Playwright no Electron"),
    ]
    for x, y, value, title, body in metrics:
        card(slide, x, y, 3.15, 1.9, title, body, WHITE, RED if y < 3 else GREEN, value)
    add_footer(slide)


def screenshot_slide(prs, number):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_background(slide)
    add_header(slide, "Interface orientada ao balcão", number, "Exemplo real do editor de preços e políticas")
    if SCREENSHOT.exists():
        slide.shapes.add_picture(str(SCREENSHOT), Inches(0.65), Inches(1.35), width=Inches(8.1), height=Inches(4.56))
    card(slide, 9.05, 1.45, 3.55, 1.35, "Decisão explícita", "Política de pizza meio a meio e cobrança de borda ficam visíveis e editáveis.", PALE_RED, RED)
    card(slide, 9.05, 3.05, 3.55, 1.35, "Operação rápida", "Preços por tamanho, indisponibilidade do dia e exclusão lógica na mesma área.", PALE_GREEN, GREEN)
    card(slide, 9.05, 4.65, 3.55, 1.35, "Identidade", "Visual amplo, alto contraste e marca Castelinho aplicada ao fluxo.", WHITE, GOLD)
    add_footer(slide)


def title_slide(prs):
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    set_background(slide, DARK_RED)
    slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(0), Inches(13.333), Inches(7.5)).fill.solid()
    slide.shapes[-1].fill.fore_color.rgb = DARK_RED
    slide.shapes[-1].line.fill.background()
    slide.shapes.add_shape(MSO_SHAPE.RECTANGLE, Inches(0), Inches(5.95), Inches(13.333), Inches(1.55)).fill.solid()
    slide.shapes[-1].fill.fore_color.rgb = RED
    slide.shapes[-1].line.fill.background()
    if LOGO.exists():
        slide.shapes.add_picture(str(LOGO), Inches(0.75), Inches(0.55), width=Inches(1.65))
    add_text(slide, "CASTELINHO PDV", 0.8, 2.05, 11.7, 0.85, 35, WHITE, True)
    add_text(slide, "A operação inteira da pizzaria, do pedido ao aprendizado", 0.82, 3.0, 11.2, 0.75, 23, RGBColor(255, 224, 201), False)
    add_text(slide, "Apresentação técnica e funcional do projeto • versão 0.1.0", 0.83, 4.05, 10.6, 0.35, 13, WHITE)
    add_text(slide, "OFFLINE-FIRST", 0.85, 6.3, 2.6, 0.4, 15, WHITE, True)
    add_text(slide, "ELECTRON • REACT • SQLITE • ESC/POS • WEBSOCKET", 5.05, 6.32, 7.2, 0.35, 12, WHITE, True, PP_ALIGN.RIGHT)


def build():
    prs = Presentation()
    prs.slide_width = Inches(13.333)
    prs.slide_height = Inches(7.5)
    title_slide(prs)
    bullet_slide(prs, "O que é o Castelinho PDV", [
        ("PROPÓSITO", "Centralizar pedidos, caixa, cozinha, delivery, estoque e gestão em uma aplicação."),
        ("POSICIONAMENTO", "Desktop Windows offline-first, com integração local para TV, tablets, celulares e impressoras."),
        ("ESTADO ATUAL", "As dez fases previstas estão documentadas como concluídas; versão do pacote: 0.1.0."),
        ("VALOR", "Menos retrabalho e perda de informação, mais rastreabilidade do atendimento ao fechamento."),
    ], 2)
    metrics_slide(prs, 3)
    architecture_slide(prs, 4)
    bullet_slide(prs, "Monorepo e separação de responsabilidades", [
        ("DESKTOP", "Electron: processo principal, preload seguro e renderer React do caixa."),
        ("DISPLAY", "React/Vite: KDS, senhas, cardápio do cliente e terminal do garçom."),
        ("SHARED + CORE", "Contratos, validação e regras puras, independentes de UI, SQL e Electron."),
        ("DB + PRINTING", "Persistência SQLite e infraestrutura ESC/POS por rede ou porta COM."),
        ("REALTIME", "Eventos WebSocket leves; o estado oficial é recarregado pelas APIs."),
    ], 5)
    journey_slide(prs, 6)
    bullet_slide(prs, "Comandas e montagem do pedido", [
        ("QUATRO CANAIS", "Mesa, balcão, retirada e delivery compartilham o mesmo núcleo de venda."),
        ("PIZZA FLEXÍVEL", "De um a quatro sabores, tamanho, borda, adicionais, quantidade e observações."),
        ("ESTADOS", "Item: pendente → em preparo → pronto → entregue; comanda: aberta → fechada."),
        ("CANCELAMENTO", "Motivo, usuário e horário são preservados; item entregue não pode ser cancelado."),
        ("HISTÓRICO", "Preço unitário fica congelado no item para não mudar com futuras edições do cardápio."),
    ], 7)
    bullet_slide(prs, "Precificação sem ambiguidades", [
        ("MEIO A MEIO", "Políticas: maior valor, média aritmética ou proporcional — padrão atual: proporcional."),
        ("BORDA", "Pode ser cobrada uma vez por pizza ou por sabor — padrão atual: por pizza."),
        ("ADICIONAIS", "Preço multiplicado pela quantidade e somado ao item."),
        ("SERVIÇO", "Taxa sugerida de 10%, perguntada no fechamento e nunca aplicada silenciosamente."),
        ("MOEDA", "Valores monetários sempre em centavos inteiros; nenhuma conta financeira usa float."),
    ], 8)
    screenshot_slide(prs, 9)
    bullet_slide(prs, "Caixa e fechamento de conta", [
        ("SESSÃO", "Abertura com fundo de troco; sangria e suprimento exigem motivo e operador."),
        ("PAGAMENTOS", "Dinheiro, débito, crédito, Pix, vale-refeição e fiado; múltiplas formas por conta."),
        ("REGRAS", "Divisão entre pessoas, desconto com motivo, taxa opcional, validação da soma e troco."),
        ("CONFERÊNCIA CEGA", "O valor esperado só aparece depois de o operador informar o valor contado."),
        ("RECIBO", "QR Pix BR Code gerado offline e pulso ESC/POS para abertura da gaveta."),
    ], 10)
    bullet_slide(prs, "Atendimento, cozinha e painel de senhas", [
        ("TABLET DO GARÇOM", "Login por PIN, mapa de mesas, comanda e pedido direto com autoria registrada."),
        ("KDS", "Fila ativa no navegador, atualização de status e sinalização de impressão ausente."),
        ("FORNADAS", "Agrupamento por porte dentro de 5 min, preservando a ordem de chegada."),
        ("RETIRADA", "A comanda aparece no painel quando todos os itens ativos estão prontos."),
        ("TEMPO REAL", "WebSocket avisa a mudança; REST devolve o estado completo e consistente."),
    ], 11)
    bullet_slide(prs, "QR de mesa: autonomia com controle", [
        ("FICHA", "QR impresso aponta para o servidor local; o IP fica fixado até atualização explícita."),
        ("CLIENTE", "Consulta cardápio, monta pizza, chama o garçom e acompanha a resposta."),
        ("PEDIDO SUGERIDO", "O envio fica pendente; não cria item nem imprime automaticamente."),
        ("ACEITE", "O servidor revalida e recalcula, abre/reutiliza a comanda e então lança o pedido."),
        ("SEGURANÇA OPERACIONAL", "O navegador nunca é fonte confiável para preço, disponibilidade ou estado."),
    ], 12, accent=GREEN)
    bullet_slide(prs, "Delivery e relacionamento com o cliente", [
        ("CADASTRO", "Busca por telefone normalizado, múltiplos endereços, complemento e referência."),
        ("TAXA", "Configurada por bairro e congelada na comanda para preservar o histórico."),
        ("O DE SEMPRE", "Sugere uma composição repetida em pelo menos dois pedidos do cliente."),
        ("ROTEIRO", "Agrupa entregas do mesmo bairro e prioriza o grupo pronto há mais tempo."),
        ("ESCOPO", "Sem app do entregador, geolocalização ou caixa separado; operação deliberadamente simples."),
    ], 13, accent=GREEN)
    bullet_slide(prs, "Cardápio e base inicial", [
        ("CATÁLOGO", "Sabores de pizza e produtos comuns têm preços por tamanho."),
        ("GESTÃO", "Categorias, sabores, produtos, bordas, adicionais e tamanhos são editáveis."),
        ("DISPONIBILIDADE", "“Indisponível hoje” remove o item da venda sem apagar o cadastro."),
        ("SEED", "40 sabores salgados, 10 doces, demais categorias, 10 mesas e 20 clientes."),
        ("PRESERVAÇÃO", "Soft delete mantém a integridade das vendas e relatórios históricos."),
    ], 14)
    bullet_slide(prs, "Estoque conectado à venda", [
        ("INSUMOS", "Unidades em g, kg, ml, l e un; estoque atual e mínimo configuráveis."),
        ("BEBIDAS", "Produtos da categoria são vinculados automaticamente ao estoque por unidade."),
        ("FICHA TÉCNICA", "Associa insumos a sabor, produto, borda ou adicional."),
        ("CONSUMO", "Venda baixa automaticamente; frações de sabor e quantidades são respeitadas."),
        ("HISTÓRICO", "Entradas, vendas, estornos, datas e custo médio preservam a rastreabilidade."),
    ], 15, accent=GREEN)
    bullet_slide(prs, "Inteligência operacional — produção e atendimento", [
        ("1 • TEMPO DO FORNO", "Simulação FIFO por lotes, recalculada com a fila atual."),
        ("2 • FORNADA", "Pizzas compatíveis agrupadas sem atrasar excessivamente quem chegou antes."),
        ("3 • UPSELL", "Mínimo de 5 amostras e associação ≥ 20%; nunca sugere item já presente."),
        ("4 • O DE SEMPRE", "Composição mais repetida do cliente, a partir de duas ocorrências."),
        ("5 • DUPLICIDADE", "Alerta para item equivalente lançado em até 3 min; o operador decide."),
    ], 16, accent=GOLD)
    bullet_slide(prs, "Inteligência operacional — previsão e controle", [
        ("6 • DEMANDA", "Mesmo dia da semana e horário; exige histórico de pelo menos 2 dias."),
        ("7 • ESQUECIMENTO", "Comanda sem atividade por mais de 40 min."),
        ("8 • RETIRADA", "Item pronto parado por mais de 10 min."),
        ("9 • ANOMALIA", "≥ 3 ocorrências e ≥ 2,5× a média dos outros operadores."),
        ("10 • ROTA", "Agrupamento por bairro com prioridade temporal."),
    ], 17, accent=GOLD)
    bullet_slide(prs, "Inteligência operacional — receita e resiliência", [
        ("11 • COMBOS", "Pares com ≥ 5 coocorrências; preço sugerido usa desconto padrão de 15%."),
        ("12 • IMPRESSÃO", "Falha de cozinha visível após esgotar tentativas, com reimpressão manual."),
        ("EXPLICABILIDADE", "Algoritmos determinísticos: limites claros, resultados testáveis e operação offline."),
        ("DADOS", "Sugestões aparecem somente quando a amostra mínima evita conclusões frágeis."),
        ("PAPEL HUMANO", "Alertas apoiam o operador; não bloqueiam decisões comerciais ou operacionais."),
    ], 18, accent=GOLD)
    bullet_slide(prs, "Relatórios para decisão", [
        ("VENDAS", "Fechamento por canal, pedidos, faturamento e ticket médio."),
        ("RESULTADO", "CMV, custos de funcionários, lucro bruto/líquido, margens e média por comanda."),
        ("PORTFÓLIO", "Ranking de sabores e curva ABC de produtos por receita."),
        ("OPERAÇÃO", "Tempo médio, SLA, cancelamentos, descontos e histórico de preços."),
        ("SAÍDA", "Exportação CSV/PDF e fechamento do dia em cupom térmico."),
    ], 19)
    bullet_slide(prs, "Impressão e hardware", [
        ("PROTOCOLO", "ESC/POS cru: rede TCP/9100 ou serial/porta COM."),
        ("BLUETOOTH", "Pareamento feito pelo Windows; o app usa a COM virtual resultante."),
        ("DESTINOS", "Cozinha, bar, caixa e entrega com configurações independentes."),
        ("FILA PERSISTENTE", "Job gravado antes do envio, status, tentativas, último erro e retry periódico."),
        ("DESCOBERTA", "Varredura da sub-rede e anúncio mDNS para facilitar a instalação local."),
    ], 20)
    bullet_slide(prs, "Dados, auditoria e consistência", [
        ("SCHEMA", "13 migrações versionadas e 34 tabelas persistentes no estado final."),
        ("INTEGRIDADE", "Chaves estrangeiras, CHECKs de estado, índices e transações de domínio."),
        ("AUDITORIA", "Eventos append-only e trilha de ações administrativas/financeiras."),
        ("HISTÓRICO", "Preços congelados na venda, taxas congeladas no delivery e soft delete."),
        ("LOCALIZAÇÃO", "Banco principal em %APPDATA%\\Castelinho PDV\\castelinho.db."),
    ], 21)
    bullet_slide(prs, "Backup, logs e recuperação", [
        ("FREQUÊNCIA", "Ao iniciar, a cada 30 min e no fechamento do caixa."),
        ("RETENÇÃO", "14 dias na pasta local de backups."),
        ("REDUNDÂNCIA", "Cópia opcional para rede ou pendrive sem bloquear o backup principal."),
        ("RESTAURAÇÃO", "Snapshot de segurança antes da troca do banco e reinício automático."),
        ("DIAGNÓSTICO", "Logs rotativos, nível configurável e painel de rede/impressão/erros."),
    ], 22, accent=GREEN)
    bullet_slide(prs, "Segurança aplicada", [
        ("LOGIN", "PIN de 4–6 dígitos com scrypt, salt aleatório e timingSafeEqual."),
        ("RENDERER", "contextIsolation ativo e Node.js desabilitado; acesso somente pelo preload."),
        ("VALIDAÇÃO", "Zod na entrada pública de pedido sugerido; regras recalculadas no servidor."),
        ("RASTREABILIDADE", "Usuário associado a cancelamentos, descontos, caixa, estoque e configurações."),
        ("REDE", "Terminal do garçom usa sessão Bearer; rotas públicas limitadas ainda pressupõem LAN confiável."),
    ], 23)
    bullet_slide(prs, "Qualidade verificada", [
        ("BUILD", "TypeScript compilado nos cinco pacotes durante a verificação."),
        ("TESTES", "443/443 testes unitários e de integração aprovados em 28/08/2026."),
        ("COBERTURA FUNCIONAL", "Preço, caixa, estoque, relatórios, impressão, banco, QR, KDS e inteligência."),
        ("E2E EXISTENTES", "10 cenários Playwright para jornadas críticas do Electron."),
        ("ESCOPO DA RODADA", "E2E não executados nesta análise; exigem build e fluxo gráfico."),
    ], 24, accent=GREEN)
    bullet_slide(prs, "Build, empacotamento e distribuição", [
        ("AMBIENTE", "Windows 10/11 e Node.js ≥ 20; Electron 36.9.5 fixado."),
        ("COMANDOS", "npm install → npm run setup → npm run dev/build."),
        ("INSTALADOR", "electron-builder + NSIS, x64, atalho e diretório selecionável."),
        ("COMPATIBILIDADE", "Versão do Electron acompanha o prebuild disponível do better-sqlite3."),
        ("DISTRIBUIÇÃO", "Sem assinatura digital atual; SmartScreen pode exibir “editor desconhecido”."),
    ], 25)
    bullet_slide(prs, "Limitações atuais", [
        ("TERMINAIS", "Sem sincronização completa entre várias instâncias desktop."),
        ("REDE", "KDS e rotas públicas com CORS amplo ainda pressupõem LAN confiável."),
        ("DELIVERY", "Sem GPS, trânsito, app do entregador ou caixa separado."),
        ("PLATAFORMA", "Electron fixado e módulos nativos tornam atualizações mais cuidadosas."),
        ("OPERAÇÃO", "Backup externo, pareamento Bluetooth e disciplina de rede dependem de configuração local."),
    ], 26, accent=DARK_RED)
    bullet_slide(prs, "Próximos passos recomendados", [
        ("1 • RELEASE", "Assinar o instalador e automatizar builds reproduzíveis."),
        ("2 • API", "Autenticar rotas, restringir CORS e separar a rede operacional."),
        ("3 • QUALIDADE", "Executar E2E e cobertura em CI Windows."),
        ("4 • CONTINUIDADE", "Testar restaurações periodicamente e monitorar backup/impressão."),
        ("5 • ESCALA", "Planejar segundo caixa e atualizar Electron/better-sqlite3 com ABI validada."),
    ], 27, accent=GREEN)
    bullet_slide(prs, "Conclusão", [
        ("MAIS QUE UM PDV", "Une venda, produção, atendimento, estoque e gestão no mesmo fluxo."),
        ("PONTO FORTE", "Offline-first, modularidade, persistência cuidadosa e impressão resiliente."),
        ("MATURIDADE", "Regras críticas amplamente testadas e decisões de escopo bem documentadas."),
        ("FOCO FUTURO", "Segurança de rede, distribuição assinada, atualização técnica e múltiplos terminais."),
    ], 28)
    prs.save(OUTPUT)
    print(OUTPUT)


if __name__ == "__main__":
    build()
