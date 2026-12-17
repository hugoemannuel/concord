# 0105. Licenciar o código sob a AGPL-3.0

- Status: aceito
- Data: 2026-12-16

## Contexto

O repositório é público e o site diz "código aberto", mas não havia arquivo de licença: sem
ele, ninguém tem permissão para usar, modificar ou hospedar o código, mesmo podendo lê-lo. O
[servidor próprio](../ai/servidor-proprio.md) já convida as pessoas a fazer isso.

A SignPath Foundation, que assina de graça o instalador do Windows de projetos abertos, exige
uma licença aprovada pela OSI em todos os componentes, sem licença comercial paralela.

## Opções consideradas

1. **MIT**: a mais simples, mas permite fechar o código e vender uma cópia modificada.
2. **GPL-3.0**: obriga a abrir o código de quem distribui o app, mas não o de quem só hospeda
   uma versão modificada do servidor.
3. **AGPL-3.0**: como a GPL, e também cobre quem oferece a versão modificada pela rede.
4. **Sem licença**: mantém o "código aberto" só no nome e impede a assinatura gratuita.

## Decisão

Opção 3, `AGPL-3.0-only`, para o backend, o desktop/web, o Android e os helpers nativos. A
Salinha é um serviço de rede, e é a AGPL que garante que melhorias feitas em cima dela voltem
para todo mundo.

## Consequências

- Cada pessoa com código no repositório precisava concordar, porque o código é dela: os sete
  aceites estão no PR #824 (quatro por comentário, três dados direto ao NicolasAlvesM).
- PR novo entra sob a mesma licença (README, "Licença").
- Dependência nova precisa ser compatível com a AGPL-3.0. As de produção de hoje são MIT, ISC,
  BSD, Apache-2.0 e OFL-1.1 (frontend conferido em 16/12/2026).
- A licença não cobre marcas, personagens e obras de terceiros (parte das molduras de avatar).

## Fontes

- Texto da licença: https://www.gnu.org/licenses/agpl-3.0.html
- OSI, AGPL-3.0: https://opensource.org/license/agpl-v3
- Condições da SignPath Foundation: https://signpath.org/terms
