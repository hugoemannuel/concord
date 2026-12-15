# 0104. Resultado automático dos palpites pelo histórico do jogador (Dota 2 e CS2)

- Status: proposto
- Data: 2026-12-15

## Contexto

O resultado automático dos palpites existe no LoL e no TFT (ADR 0081 e 0098):
o `palpite` acha a partida **em andamento** pela API da Riot, fecha os
palpites no 5º minuto do jogo e depois lê o resultado. Quem transmite Dota 2
e CS2 pede o mesmo.

Forças:

- Dota 2 e CS2 não têm API de partida ao vivo para um jogador qualquer. Só
  dá para saber da partida **depois que ela acaba**, pelo histórico do
  jogador num serviço de terceiros.
- O palpite precisa continuar justo: ninguém palpita vendo o jogo andar, e
  quem joga não cancela ao ver que vai perder.
- Nada pode rodar na máquina de quem joga: o resultado não pode ser forjável.
- Sem dependência nova; sem inflar o `palpite.Service` nem o `riot`.

## Opções consideradas

1. **Game State Integration (GSI) na máquina do jogador.** O jogo manda o
   estado ao vivo para um endereço local. Contra: o dado sai da máquina de
   quem joga, que é quem tem interesse no resultado (forjável), e pede
   arquivo de configuração e um programa rodando.
2. **Steam Web API / login da Steam (OpenID).** Contra: os termos da Valve
   proíbem usar a API em apostas; o `GetMatchDetails` do Dota está quebrado
   desde 2024; o CS2 não tem endpoint de partida.
3. **Resolvedor "por histórico" com serviços de terceiros** (escolhida). O
   servidor lê o histórico depois da partida e confere a justiça com o
   horário de início dela.

## Decisão

Opção 3. O `palpite` ganha uma segunda forma de `Resolver`: além do
`LiveResolver` (LoL, TFT: `Find` e `Result`), o `HistoryResolver` com
`Finished(conta, from)`, que devolve a primeira partida terminada que começou
em `from` ou depois (referência, início e resultado). Os modos `dota` e `cs2`
são por histórico (`Mode.History`). Regras, todas no motor
(`palpite/auto_history.go`):

- Ao abrir: exige a conta vinculada e grava no palpite; não procura partida.
  Os palpites fecham como no manual (janela ou trava).
- O tick consulta `Finished(conta, aberto − 5 min)` a partir de 10 min depois
  de abrir (antes nenhuma partida terminou) e no máximo a cada 60 s.
- Partida que começou **mais de 15 min depois de abrir** cancela (a espera do
  LoL). Palpites **abertos depois do 5º minuto** da partida cancelam (a mesma
  conta do `findMatch` do LoL). Partida que **terminou com os palpites ainda
  abertos** cancela (partida curta ou W.O.: quem palpitou depois do fim já
  sabia o resultado). Partida anulada (fila que não vale, conta fora)
  cancela. Senão trava (se aberto) e resolve: vitória = opção a.
- Nenhuma partida até 15 min + 3 h depois de abrir cancela. Erro do serviço e
  429 só adiam (`RateLimitedError`).
- Cancelar à mão: aberto, quem abriu ou transmite cancela; travado, só quem
  modera sem ter palpitado cancela direto e o resto pede ao outro lado. A
  trava já garantia isso (`cancel_actions.go`); no LoL a regra extra é a da
  partida achada, que no histórico só acontece no fim.
- O `auto` do JSON fica `waiting` enquanto ativo (não existe `in_game`) e
  `finished` depois: o app antigo segue entendendo.

Fontes:

- **Dota 2: OpenDota** (`platform/opendota`, `internal/dota`). API pública sem
  chave (60 pedidos/min e 3.000/dia; `OPENDOTA_API_KEY` usa o plano pago),
  desligada até `OPENDOTA_LIGADO=1` (não pede chave, então quem liga é o
  dono do servidor). `recentMatches` traz
  `start_time`, `player_slot` e `radiant_win`. Só filas `lobby_type` 0
  (normal) e 7 (ranqueada); a lista vem de `odota/dotaconstants`,
  `json/lobby_type.json`. A pessoa informa o Friend ID ou o SteamID64
  (`account_id = steamid64 − 76561197960265728`). O jogador precisa expor os
  dados públicos de partida.
- **CS2: FACEIT Data API v4** (`platform/faceit`, `internal/cs2`), com
  `FACEIT_API_KEY`. O histórico (`/players/{id}/history?game=cs2`) traz
  `started_at`, `finished_at`, `results.winner` e os times com os jogadores;
  vitória é o `winner` ser a chave do time da conta. Só partidas jogadas na
  FACEIT.
- **CS2 pelo Leetify ficou de fora.** A Public API do Leetify cobre o
  matchmaking da Valve, mas as partidas só têm `finished_at`, sem horário de
  início nem duração: não dá para aplicar as regras dos 15 min e do 5º
  minuto. As diretrizes deles também proíbem guardar dados além de cache de
  8 h ("You may not use the API to build or keep historical records").

As colunas `riot_*` do palpite guardam a conta (`riot_conta`: o nome
mostrado; `riot_puuid`: o `account_id` do Dota ou o `player_id` da FACEIT) e a
partida achada (`riot_partida`, `riot_inicio`), sem migration de colunas; os
nomes ficaram do LoL. Migrations: 000260 alarga o CHECK de `palpites.modo`
(compatível com o binário antigo), 000261 cria `dota_contas` e 000262,
`cs2_contas`. O limitador de pedidos saiu do `riotapi` para
`platform/apilimit` e serve aos três clientes.

O Valorant segue de fora: a Riot só libera a API dele com chave de produção e
login da Riot de cada jogador (RSO); a API não oficial HenrikDev não serve
para produção.

## Consequências

- Mais fácil: outro jogo com histórico público é outro `HistoryResolver` e
  uma entrada no mapa de resolvers; a lista da call ganha `dota_sharers` e
  `cs2_sharers` sem mudar os campos antigos.
- O resultado sai alguns minutos depois do fim da partida (na OpenDota, 1 a
  5 min), e o palpite fica travado esperando. Quem joga Dota sem expor os
  dados públicos tem o palpite cancelado pelo prazo.
- A OpenDota grátis tem 3.000 pedidos por dia: cada palpite Dota faz no
  máximo uma consulta por minuto (até ~195 numa espera de 3 h 15 min).
- A fazer antes de ligar o CS2 em produção: conferir o contrato com uma
  chave de verdade (a documentação não diz se `started_at` vem em segundos
  ou milissegundos, os valores de `status` e de `results.winner` nem a ordem
  do histórico; o cliente aceita as duas unidades e decide o vencedor pelas
  chaves dos times) e ler os termos de uso da FACEIT para desenvolvedores
  (<https://developers.faceit.com/terms>, que recusou a leitura automática).

## Fontes

- OpenDota: <https://docs.opendota.com>; constantes:
  <https://github.com/odota/dotaconstants> (`json/lobby_type.json`,
  `json/game_mode.json`). Contrato conferido na API real em 15/12/2026.
- FACEIT Data API: <https://docs.faceit.com/docs/data-api/> e o swagger
  <https://open.faceit.com/data/v4/docs/swagger.json>.
- Leetify Public API: <https://api-public-docs.cs-prod.leetify.com/> e
  <https://leetify.com/blog/leetify-api-developer-guidelines>.
- Valorant: <https://developer.riotgames.com/docs/valorant>.
