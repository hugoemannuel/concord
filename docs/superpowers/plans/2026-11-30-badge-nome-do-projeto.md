# Plano: badge lendário de quem sugeriu o nome vencedor

Pedido: badge de nível lendário para quem sugeriu o nome que ficou definido no
fim do prazo da votação do novo nome (`internal/namevote`).

Arquitetura: segue o padrão dos badges exclusivos (Fundador, Caçador de bugs,
Top 10): catálogo em código, valor vindo de uma tabela própria, sem ADR. A
concessão automática liga dois domínios pela regra do repo: o `namevote`
declara a interface pequena `BadgeGranter` e o `cmd/wire_namevote.go` passa o
`*badge.Service`.

Regras decididas:

- Ganha o autor do **único** nome mais votado (pelo menos 1 voto) quando o
  `CloseDue` fecha a votação (uma vez só, `MarkNotified`).
- Empate ou zero votos: ninguém ganha; o time concede à mão depois de decidir
  (SQL em `docs/HOSPEDAGEM.md`). A DM do bot ao time diz isso numa frase.
- Idempotente: `INSERT ... ON CONFLICT DO NOTHING`; autor que não existe mais
  vira erro, logado. Falha ao conceder não impede a publicação nem a DM.
- Badges ocultos: o badge conta como fechado (como o Fundador): só uma pessoa
  pode ter.

## Tarefas (teste primeiro em cada uma)

1. **badge, catálogo e valor**: categoria `batismo` (exclusiva, 1 tier
   lendário, unidade `name_vote`), logo depois do Top 10; `Stats.Batismo` e
   `valueFns["batismo"]`; `closedFor("batismo") = true`. Testes:
   `batismo_test.go` (tiers, avaliação, oculto).
2. **badge, banco**: migration `000227_badge_batismo` (tabela `badge_batismo`),
   `Repository.Stats` lê a tabela, `Repository.GrantBatismo` grava
   (idempotente; usuário inexistente = `ErrUserNotFound`). Teste com Postgres.
3. **badge, serviço**: `Service.GrantBatismo` grava e reavalia na hora
   (`Refresh`, aviso `badge:unlock`). Teste com o fakeStore.
4. **namevote**: `winner(t)`, `BadgeGranter`, `WithBadge`, `grantBadge` e a
   frase da DM; `CloseDue` concede antes de avisar. Testes: vencedor único,
   empate, sem votos, falha ao conceder, sem granter, uma vez só.
5. **wire**: `wireEngagement` devolve o `*badge.Service`; `wireNameVote` liga.
6. **app (desktop e mobile)**: unidade `name_vote` nos tipos e textos
   (estatística, visão pública, escada) e a arte `batismo-1` (256 e 64 px; no
   mobile, a de 64 no `badgeArtMap`). Testes em `lib/`.
7. **docs**: `docs/HOSPEDAGEM.md` (conceder, conferir, tirar).

Verificação: `affected-tests loop` por ciclo; no fim `affected-tests pr`,
`crap.mjs` e `check-migrations.mjs origin/develop`, com os testes de banco num
Postgres descartável (`go test -p 1`).
