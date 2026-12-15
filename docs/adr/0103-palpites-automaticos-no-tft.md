# 0103. Resultado automático dos palpites no TFT, como segundo resolver com chave própria

- Status: proposto
- Data: 2026-12-15

## Contexto

O resultado automático dos palpites existe só no League of Legends (ADR
0081): o `palpite` pergunta a um `Resolver` pela partida em andamento e pelo
resultado, e o `riot.Service` responde com o spectator-v5 e o match-v5.
Quem transmite Teamfight Tactics pede o mesmo.

Forças:

- O TFT tem endpoints próprios: partida ao vivo no spectator-tft-v5 (mesmo
  formato do spectator do LoL) e partida terminada no tft-match-v1, com a
  colocação de 1 a 8 em vez de vitória ou derrota.
- O acesso ao TFT é um produto à parte no portal da Riot: a chave do LoL de
  hoje recebe 403 em todo endpoint do TFT. Não há chave com acesso ao TFT
  para testar; o contrato vem da documentação da Riot.
- O PUUID é cifrado por chave: o gravado em `riot_contas` veio da chave do
  LoL e não serve numa chave diferente.
- Sem dependência nova, sem inflar o `riot.Service` nem o `palpite.Service`.

## Opções consideradas

1. **Um resolver só, que muda pelo modo do palpite.** O `riot.Service`
   saberia dos dois jogos e o `palpite` passaria o modo em cada chamada.
   Contra: a interface `Resolver` muda e o serviço junta duas chaves e dois
   contratos.
2. **Um `Resolver` por modo** (escolhida). O `palpite` guarda
   `map[Mode]Resolver`; o TFT é outro tipo (`riot.TFT`) que reaproveita a
   conta vinculada do LoL e tem a própria chave e lista de filas.
3. **Gravar o PUUID do TFT ao vincular** (coluna nova em `riot_contas`).
   Contra: migration, vínculo que passa a depender de duas chaves e contas já
   vinculadas sem o PUUID do TFT.

## Decisão

Opção 2. O modo `tft` usa a chave `RIOT_TFT_API_KEY` (vazia = desligado) e
só vale junto da `RIOT_API_KEY`, que continua sendo a do vínculo. Com as duas
chaves iguais, o TFT usa o PUUID gravado e o mesmo cliente (um limitador);
diferentes, o PUUID da chave do TFT vem do account-v1 pelo Riot ID gravado,
na abertura do palpite, e fica fixado nele como a conta já fica hoje. Top 4
é vitória (opção a) e 5º a 8º é derrota (opção b), também no Double Up;
conta fora da partida anula. Só normal (1090), ranqueada (1100) e Double Up
(1160).

O Valorant fica de fora: a Riot só libera a API dele com chave de produção e
login da Riot de cada jogador (RSO), e não há endpoint de partida em
andamento para fechar os palpites no começo do jogo.

## Consequências

- Mais fácil: outro jogo da Riot com o mesmo fluxo é outro `Resolver` e uma
  entrada no mapa; a lista da call ganha `tft_sharers` sem mudar o
  `lol_sharers` dos apps antigos.
- Com chaves diferentes, cada abertura de palpite TFT faz um pedido a mais
  (account-v1), e quem trocou de Riot ID depois de vincular precisa vincular
  de novo para ter o TFT.
- Migration 000259 só alarga o CHECK de `palpites.modo`; o binário antigo
  segue funcionando com o banco migrado.
- A fazer: conferir o contrato com uma chave que tenha acesso ao TFT antes de
  ligar `RIOT_TFT_API_KEY` em produção.

## Fontes

- Portal da Riot, spectator-tft-v5 e tft-match-v1:
  <https://developer.riotgames.com/apis>
- Filas do TFT: Data Dragon, `tft-queues.json` (versão 16.24.1).
- Valorant (RSO e chave de produção):
  <https://developer.riotgames.com/docs/valorant>
