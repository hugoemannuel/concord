# Salinhas em Jogo (#829) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Painel entre servidores para completar times (vagas) e marcar duelos, com acesso de visitante à call da partida e DM do Salinha Bot.

**Architecture:** Domínio novo `backend/internal/salinhasemjogo` (lugares por linha, pegar com `UPDATE` condicional + `FOR UPDATE SKIP LOCKED`), acesso pela função nova `guest.IssuePass` (ADR 0106), DM pelo `salinhaBotNotifier`. Desktop/web em `features/salinhasEmJogo/`.

**Tech Stack:** Go 1.26 + Gin + pgx; React + Zustand + Tailwind v4; vitest.

**Spec:** `docs/superpowers/specs/2026-12-17-salinhas-em-jogo-design.md`

## Global Constraints

- Português em código, comentários, UI e commits; commits convencionais, sem atribuição de IA.
- CRAP ≤ 15 em toda função tocada; nenhum arquivo tocado > 400 linhas cresce.
- Sem dependência nova. Testes Go só com stdlib.
- Migration `000265_salinhas_em_jogo` (up e down).
- Limites: vagas 2–10 jogadores; duelo 1–5 por lado; `starts_at` entre agora+5 min e agora+7 dias; jogo ≤ 64 runas; recado ≤ 200 runas; 3 partidas abertas por pessoa; 10 publicações/hora.
- Acesso de visitante até `starts_at + 3h`, permissões `Speak | Stream`.
- UI: `shared/ui` (Button `contrast` na ação principal, Modal, ícones SVG), tokens, 44 px de toque, 360/768/1280 px.
- Textos de UI e DMs exatamente os aprovados (canvas + seção "Textos" da spec).

## Review Focus

- Dois pegando o último lugar ao mesmo tempo: exatamente um ganha (teste de repositório concorrente, Task 2).
- Membro do servidor que publicou pega vaga: ganha lugar, nenhum acesso de visitante (Task 4).
- Banido do servidor que publicou: não vê a partida e não pega lugar (Tasks 3 e 4).
- Desligar a opção com lugares ocupados: partidas canceladas, acessos encerrados, DMs (Task 3).
- Desfazer o aceite do desafio: lado B inteiro liberado e avisado (Task 4).

---

### Task 1: `guest.IssuePass` / `guest.EndPassByID`

**Files:** Create `backend/internal/guest/issue.go`, `backend/internal/guest/issue_test.go`.

**Interfaces — Produces:**
- `type IssueInput struct { ServerID, ChannelID, UserID, IssuedBy string; ExpiresAt time.Time }`
- `func (s *Service) IssuePass(ctx context.Context, in IssueInput) (passID string, err error)` — `"", nil` quando já é membro; `ErrNotFound` banido; `ErrNotVoiceChannel` canal de texto. Grava convite (`CreatedBy=IssuedBy`, `Permissions=Speak|Stream`, hash de token aleatório descartado) e o acesso; `announce`.
- `func (s *Service) EndPassByID(ctx context.Context, passID, reason string)` — encerra pelo caminho `end` se ativo; nada se não.

- [ ] Testes: emite para não membro (perms e prazo certos, `HasGuestPass` true); membro → `""`; banido → `ErrNotFound`; `EndPassByID` tira o acesso e manda `guest:ended`.
- [ ] Rodar `go test ./internal/guest -run Issue` (falha), implementar, passar. Commit `feat(visitante): acesso emitido pelo sistema (ADR 0106)`.

### Task 2: migration, modelo e repositório

**Files:** Create `backend/migrations/000265_salinhas_em_jogo.{up,down}.sql`, `backend/internal/salinhasemjogo/{model.go,repository.go,repository_db_test.go}`.

Tabelas e SQL de pegar lugar: spec § Backend. Modelo: `Match`, `Seat`, `Kind` (`vagas`|`duelo`), `Side` (`a`|`b`), erros `ErrNotFound, ErrFull, ErrAlreadyIn, ErrGone, ErrNotParticipating, ErrInvalid*, ErrTooManyOpen, ErrForbidden, ErrBanned`.

Repositório (assinaturas principais): `Create(ctx, *Match, placeholders int) error` (cria lugares; lugar 0 do lado A = criador), `Get(ctx, id) (*Match, []Seat, error)`, `ListOpen(ctx, kind, now) ([]Match, error)`, `ListMine(ctx, userID, now)`, `Claim(ctx, matchID, side, userID) (position int, err error)`, `SetPass(ctx, matchID, userID, passID)`, `Release(ctx, matchID, userID) (*Seat, error)`, `SetChallenger(ctx, matchID, serverID, userID) error` (só se nulo), `ClearSide(ctx, matchID, side) ([]Seat, error)`, `Cancel(ctx, id) ([]Seat, error)`, `CountOpenBy(ctx, userID, now) (int, error)`, `EndDue(ctx, now) (int64, error)`, `OptIn(ctx, serverID) (bool, error)`, `SetOptIn(ctx, serverID, on) error`, `OpenOfServer(ctx, serverID) ([]string, error)`.

- [ ] Testes com banco: 20 goroutines, 2 lugares livres → 2 ganham, 18 `ErrFull`; mesma pessoa duas vezes → `ErrAlreadyIn`; soltar libera; `EndDue` só vence `starts_at+3h`.
- [ ] Commit `feat(salinhas): tabelas e repositório`.

### Task 3: serviço (publicar, listar, cancelar, opção)

**Files:** Create `backend/internal/salinhasemjogo/{service.go,optin.go,service_test.go,fakes_test.go}`.

Interfaces consumidas (pequenas): `Membership{IsMember, IsBanned}`, `Perms{Require(ctx, serverID, userID, want int64) error}`, `Channels{Channel(ctx,id)(*channel.Channel,error)}`, `Access{IssuePass, EndPassByID}`, `Notifier{Notify(ctx,userID,text)}`, `Publisher{BroadcastAll([]byte)}`, `Directory{ServerName(ctx,id) string}`.

`Publish(ctx, userID, PublishInput) (*MatchView, error)`, `List(ctx, userID, kind) ([]MatchView, error)`, `Get`, `Cancel(ctx, userID, id)`, `OptIn(ctx, serverID) (bool, error)`, `SetOptIn(ctx, actorID, serverID, on bool)`.

- [ ] Testes: validação (limites da Global Constraints), não membro/servidor fora → erro, 4ª partida aberta → `ErrTooManyOpen`, lista esconde banidos e servidores fora, cancelar avisa e encerra acessos, desligar cancela as abertas.
- [ ] Commit `feat(salinhas): publicar, listar e participar`.

### Task 4: lugares, desafio, acesso e DMs

**Files:** Create `backend/internal/salinhasemjogo/{seats.go,access.go,texts.go,seats_test.go}`.

`Claim(ctx, userID, id, side)`, `Release(ctx, userID, id)`, `AcceptChallenge(ctx, userID, id, serverID)`, `UndoChallenge(ctx, userID, id)`. Acesso: `IssuePass` com `ExpiresAt = starts_at+3h`, `SetPass`, DM com o texto aprovado e link `/channels/<server>/<channel>`. Falha da DM só registra.

- [ ] Testes: membro do servidor que publicou não ganha acesso; banido → `ErrBanned`; duelo exige membro do lado; desfazer aceite libera lado B e avisa; soltar encerra o acesso; criador não solta (`ErrForbidden`).
- [ ] Commit `feat(salinhas): lugares, desafios e convite na DM`.

### Task 5: varredor, HTTP e ligação

**Files:** Create `backend/internal/salinhasemjogo/{sweeper.go,handler.go,routes.go,handler_test.go}`, `backend/cmd/wire_salinhas_em_jogo.go`; Modify `backend/cmd/wire.go` (chamada).

Rotas e status: spec § Rotas e § Erros. Varredor a cada minuto (`EndDue`). Evento `salinhas:changed` `{id}`.

- [ ] Testes de handler para a tabela de erros. `go build ./... && go vet ./...`. Commit `feat(salinhas): rotas e varredor`.

### Task 6: front — api, lógica e store

**Files:** `frontend/src/renderer/src/features/salinhasEmJogo/{api/salinhas.ts,lib/matches.ts,lib/matches.test.ts,store/salinhasStore.ts,hooks/useSalinhas.ts}`.

`lib/matches.ts`: `freeSeatsLabel(n)`, `seatDots(match)`, `canClaim(match, me)`, `sideOf(match, serverIds)`. Store com `list`, `byId`, `refresh(kind)`, ouvindo `salinhas:changed`.

- [ ] Testes de `lib/`; commit.

### Task 7: front — página, cartões, publicar, duelo

**Files:** `components/{MatchCard,DuelCard,SeatDots,PublishModal,DuelView}.tsx`, `pages/SalinhasEmJogo.tsx`, testes de `SeatDots` e `PublishModal`; Modify o roteador e a entrada do rank no `ServerRail` (ou onde o rank é aberto).

- [ ] Testes, responsivo 360/768/1280, commit.

### Task 8: front — configurações e anúncio

**Files:** `components/{SalinhasEmJogoSection,SalinhasEmJogoAnnouncement}.tsx`; Modify `features/servers/lib/serverSettingsNav.ts` (+ teste), o renderizador de seções, `features/announcements/lib/registry.ts`.

- [ ] Testes, commit.

### Task 9: verificação

- [ ] `node scripts/affected-tests.mjs pr` verde; `node scripts/crap.mjs`; `node scripts/check-design.mjs`; skill `web-design-guidelines` nos arquivos de UI.
