# Hardware — impressoras, Bluetooth e TV

## Impressoras térmicas (ESC/POS)

O Castelinho fala **ESC/POS cru** por rede (porta `9100`, padrão
JetDirect/RAW) ou por porta serial/COM — não depende do spooler do Windows
nem de um driver específico. Qualquer impressora térmica (58 mm ou 80 mm)
que aceite comandos ESC/POS nessas duas formas deve funcionar.

Isso cobre a grande maioria das térmicas vendidas pra PDV/delivery no
Brasil, entre elas as famílias:

| Marca | Modelos típicos |
|---|---|
| Elgin | i9, i7, i8 |
| Bematech | MP-4200 TH |
| Epson | TM-T20, TM-T88 |
| Tanca | TP-650, TP-550 |
| Diebold/GPrinter | GP-58, GP-80 |

> Isso não é uma lista de laboratório — é o conjunto de modelos que
> normalmente respondem a ESC/POS puro por rede/serial, que é o que o app
> fala. Antes de comprar, confirme com o fabricante que o modelo aceita
> **impressão por rede (porta 9100)** ou **porta serial/COM**, e teste um
> cupom de verdade pela tela de Configurações antes de usar em produção.

### Configurando por rede

1. Configure a impressora com um **IP fixo** na sua rede (siga o manual
   dela — geralmente pelo próprio painel ou um utilitário do fabricante).
2. Em Configurações → Impressoras, escolha o destino (Cozinha, Bar, Caixa
   ou Entrega), tipo **Rede**, e informe o IP e a porta (`9100` por
   padrão).
3. Ou toque em **Buscar na rede** — o app varre a sub-rede local e lista
   as impressoras que responderem na porta 9100.

### Configurando por serial ou Bluetooth

O Windows pareia impressora Bluetooth como uma **porta COM virtual** — o
Castelinho não faz pareamento Bluetooth sozinho, só fala com a porta COM
depois que o Windows já fez o trabalho:

1. Ligue a impressora e coloque em modo de pareamento (veja o manual dela).
2. No Windows: **Configurações → Bluetooth e outros dispositivos →
   Adicionar dispositivo → Bluetooth**, selecione a impressora e confirme.
3. Depois de pareada, veja qual porta COM o Windows criou: **Painel de
   Controle → Dispositivos e Impressoras** (clique com o botão direito na
   impressora → Propriedades → aba Serviços/Hardware) ou pelo
   **Gerenciador de Dispositivos → Portas (COM e LPT)**.
4. No Castelinho, em Configurações → Impressoras, escolha o destino, tipo
   **Serial**, e selecione a porta COM na lista (o app já busca as portas
   disponíveis sozinho).

Impressora serial antiga (não-Bluetooth) usa o mesmo caminho — só muda que
a porta COM já existe fisicamente, sem precisar parear nada.

### Se a impressão falhar

A fila de impressão tenta de novo sozinha algumas vezes. A tela de
**Diagnóstico** mostra o status de cada impressora configurada e o último
erro de cada uma — comece por ali. Erros comuns: impressora desligada,
fora da rede (IP mudou — considere fixar o IP dela no roteador), porta COM
em uso por outro programa, ou papel acabando (a própria impressora
geralmente avisa piscando uma luz).

## Painel de TV (cozinha e senhas)

O painel roda num navegador comum — TV com navegador embutido, Chromecast
com um tablet, ou qualquer Smart TV/tablet na mesma rede Wi-Fi do caixa:

- `http://<IP-DO-CAIXA>:8420/display/?tela=kds` — fila da cozinha.
- `http://<IP-DO-CAIXA>:8420/display/?tela=senhas` — painel "pronto pra
  retirar", com som quando uma comanda fica pronta.
- `http://<IP-DO-CAIXA>:8420/display/?tela=garcom` — terminal de atendimento
  no tablet; o garçom entra com o PIN cadastrado no sistema.
- `http://<IP-DO-CAIXA>:8420/display/` sem `?tela=` mostra um menu pra
  escolher.

O IP do computador do caixa aparece na tela de **Diagnóstico**, junto com
um QR code que já aponta pro painel — mais rápido que digitar o endereço
na TV. Se o roteador trocar o IP do computador, a tela de Diagnóstico
avisa que a rede mudou.

> Coloque a TV/tablet em modo "tela sempre ligada" (sem suspender) nas
> configurações de energia do próprio dispositivo — o app não controla
> isso, é uma configuração do sistema operacional da TV/tablet.
