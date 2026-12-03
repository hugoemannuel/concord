# 0081. Palpites por pontos nas lives e resultado automático pela Riot (LoL)

- Status: proposto
- Data: 2026-12-03

## Contexto

O dono quer que quem assiste a live de um amigo numa call possa "brincar de
adivinha" sobre o que está sendo transmitido (qualquer live, não só jogo), com
integração direta com a Riot no que der. O app já recebe dinheiro (créditos,
ADR 0079 e 0080).

Forças:

- Aposta com dinheiro (ou com algo que vire dinheiro) é jogo de azar: a lei
  brasileira, os termos do Stripe e a política da Riot ("no gambling") a
  proíbem para um app como a Salinha.
- A API da Riot com chave comum dá a conta pelo Riot ID (account-v1), a partida
  em andamento (spectator-v5) e o resultado (match-v5) do LoL. Valorant só com
  chave de produção e login da Riot de cada jogador (RSO), sem "partida em
  andamento".
- A política da Riot também proíbe dar informação da partida que o jogador não
  teria e alternativas a ranking de habilidade.
- Sem dependência nova (AGENTS.md, regra 7); sem método novo no
  `call/service.go`.

## Opções consideradas

1. **Aposta com dinheiro ou créditos.** Descartada: é jogo de azar para a lei,
   o Stripe e a Riot.
2. **Pontos compráveis** (com créditos ou dinheiro). Descartada: ponto que se
   compra vira valor, e o palpite volta a ser aposta.
3. **Pontos só ganhos, sem valor** (escolhida). Saldo à parte, que não se
   compra, não se transfere e não vira crédito nem dinheiro.

## Decisão

Opção 3, em dois domínios novos e um cliente de plataforma:

- `internal/palpite`: palpites de duas opções sobre a live de alguém numa
  call, bolo dividido (quem acertou divide o total na proporção do que pôs,
  arredondado para baixo), razão de pontos próprio (lançamentos só de
  inserção com chave única e saldo com `CHECK >= 0`), ações por REST, eventos
  pelo Hub (`palpite:update` na sala da call, `palpite:pontos` na sala da
  pessoa) e um tick de 15 s que trava as janelas vencidas, acompanha o fim da
  live e cancela o que venceu. Lê a call por interface (participantes, quem
  transmite, quem modera e `CallSnapshots`), com as consultas novas num
  arquivo à parte (`call/live_queries.go`).
- `internal/riot`: conta informada (Riot ID → PUUID, sem login da Riot) e a
  implementação de `palpite.Resolver` para o LoL.
- `internal/platform/riotapi`: `net/http`, cabeçalho `X-Riot-Token`, limitador
  próprio (20/s e 100/2 min) e respeito ao `Retry-After` do 429, sem dormir
  mais de 2 s dentro do cliente.

Pontos e créditos nunca se misturam: nenhum import entre `palpite` e
`creditos`, nenhuma rota que compre, transfira ou converta pontos. Como os
pontos são ganhos fica para depois (decisão do dono): por ora só o time
(`TECH_TEAM_USER_IDS`) recebe os 1.000 iniciais.

## Consequências

- O palpite manual funciona em qualquer servidor, sem chave nenhuma; o modo
  LoL só com `RIOT_API_KEY`.
- Valorant fica manual até a chave de produção (o pedido usa esta feature como
  protótipo).
- O painel mostra só o resultado de quem transmite e ninguém vê ranking de
  acertos.
- Riot fora do ar ou limitada só adia o resultado; o palpite nunca resolve
  sem a resposta da Riot e cancela sozinho (15 min sem partida, 3 h sem
  resultado).
- Mais uma chave para guardar e renovar (a de desenvolvimento vale 24 h).

## Fontes

- Spec: `docs/superpowers/specs/2026-12-03-palpites-e-riot-design.md`
- https://developer.riotgames.com/docs/portal (chaves, limites, política)
- https://developer.riotgames.com/apis (account-v1, spectator-v5, match-v5)
