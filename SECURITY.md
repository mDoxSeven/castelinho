# Política de segurança

## Relatando uma vulnerabilidade

Não abra uma issue pública com PINs reais, dados de clientes, chaves Pix,
endereços de rede, bancos SQLite ou detalhes que facilitem exploração.
Use a opção **Security → Report a vulnerability** do GitHub para comunicar o
problema de forma privada ao mantenedor.

Inclua uma descrição reproduzível, impacto, versão afetada e uma sugestão de
correção, se houver. O mantenedor fará a triagem antes de qualquer divulgação.

## Modelo de segurança atual

O Castelinho é projetado para operar em uma rede local confiável. O terminal do
garçom usa sessão autenticada, mas KDS, cardápio/QR e algumas rotas operacionais
continuam acessíveis na LAN. Não exponha a porta `8420` diretamente à internet;
use uma rede operacional isolada e troque todos os PINs de demonstração antes de
usar dados reais.
