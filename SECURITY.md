# Política de segurança

## Relatando uma vulnerabilidade

Não abra uma issue pública com PINs reais, dados de clientes, chaves Pix,
endereços de rede, bancos SQLite ou detalhes que facilitem exploração.
Use a opção **Security → Report a vulnerability** do GitHub para comunicar o
problema de forma privada ao mantenedor.

Inclua uma descrição reproduzível, impacto, versão afetada e uma sugestão de
correção, se houver. O mantenedor fará a triagem antes de qualquer divulgação.

## Modelo de segurança atual

O Castelinho é projetado para uma rede local confiável. Garçom e cozinha exigem
um PIN pessoal definido no computador do PDV. Os QR codes de mesa assinados
precisam ser reimpressos após atualizar uma instalação antiga. O cardápio e o
painel de senhas permanecem públicos para os dispositivos da rede local.

O servidor usa HTTP na rede local. Isole a rede operacional e mantenha a
porta `8420` fora da internet.
