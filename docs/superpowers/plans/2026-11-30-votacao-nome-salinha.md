# Votação do novo nome da Salinha — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** modal (desktop/web) para sugerir e votar no novo nome; fecha na data de `VOTACAO_NOME_ATE` e o Salinha Bot avisa os devs.

**Architecture:** módulo novo `backend/internal/namevote` (model → repository → service → handler → routes) ligado em `cmd/wire_namevote.go`, job de 1 min que fecha e avisa uma vez; feature `frontend/.../features/namevote` com store próprio, modal montado como `idle` do `ReleaseGate` e card nas Novidades.

**Tech Stack:** Go 1.26 + Gin + pgx; React + Zustand + Tailwind v4 (tokens); Vitest; testes Go com fakes e DB opcional (`TEST_DATABASE_URL`).

**Spec:** `docs/superpowers/specs/2026-11-30-votacao-nome-salinha-design.md`

## Global Constraints

- Textos: exatamente os da seção "Textos" da spec (inclusive os 3 aprovados depois).
- Sem dependência nova (`golang.org/x/text` é indireta: não usar; dobra de acentos à mão).
- CRAP ≤ 15 em toda função tocada; nenhum arquivo novo > 400 linhas; nada em `callStore`/`chatStore`/`serverStore`.
- UI só com `shared/ui` (`Modal`, `Button`, `Input`, ícones SVG), tokens, `focus-ring`; sem `#5865f2`/variant `primary` nos botões da votação: ações principais `variant="secondary"`, "Seu voto" `variant="success"`.
- Responsivo 360/768/1280; Enter sugere; todos os controles alcançáveis por Tab.
- Migration `000224_name_vote` (a 000223 é a correção do changelog).
- Commits em português, sem atribuição de IA.

## Review Focus

- Dois "Sugerir" iguais ao mesmo tempo (corrida no `name_key` único): o segundo vira voto, não 500 → teste de repositório/serviço com erro de unicidade.
- Votar/sugerir depois de `ends_at` com o modal aberto: 409 `closed` e a UI mostra fechada → teste no handler e no store.
- Backend reinicia depois de fechar: o bot não manda a DM de novo → teste de `CloseDue` com resultado já gravado.
- Nome só com espaços, emoji ou 25+ caracteres: 400 `invalid_name` com a mensagem certa → teste de `name.go`.
- Sugestão removida pelo tech era o voto da pessoa: `my_vote` volta a nulo no próximo GET/WS → teste no serviço/store.

---

### Task 1: Regras de nome (puras)

**Files:** Create `backend/internal/namevote/name.go`, Test `backend/internal/namevote/name_test.go`

**Interfaces — Produces:** `CleanName(raw string) (string, error)` (trim + espaços colapsados; 2–24 runas; só letras Unicode, dígitos, espaço, `-`, `'`; erro `ErrInvalidName`), `NameKey(name string) string` (minúsculas, sem acento — mapa à mão de á à â ã ä é ê è ë í ì î ï ó ò ô õ ö ú ù û ü ç ñ —, sem espaços/hífen/apóstrofo).

- [ ] Teste: `CleanName("  Resenha   da  Galera ")` → `"Resenha da Galera"`; `""`, `"   "`, `"a"`, 25 runas, `"Toca 🔥"`, `"<b>"` → `ErrInvalidName`; `"Pé-de-Moleque"` e `"D'Ávila"` aceitos. `NameKey("Pé de Moleque") == NameKey("pe-de-moleque") == "pedemoleque"`.
- [ ] Rodar `go test ./internal/namevote -run Name` → FAIL (não compila).
- [ ] Implementar. Rodar → PASS. Commit `feat(votacao-nome): regras do nome sugerido`.

### Task 2: Migration + repositório

**Files:** Create `backend/migrations/000224_name_vote.{up,down}.sql`, `backend/internal/namevote/model.go`, `repository.go`, Test `repository_db_test.go` (pula sem `TEST_DATABASE_URL`)

Tabelas: `name_vote_suggestions (id UUID PK default gen_random_uuid(), name TEXT NOT NULL, name_key TEXT NOT NULL UNIQUE, author_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`, `name_vote_votes (user_id UUID PK REFERENCES users ON DELETE CASCADE, suggestion_id UUID NOT NULL REFERENCES name_vote_suggestions ON DELETE CASCADE, voted_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`, `name_vote_results (ends_at TIMESTAMPTZ PK, notified_at TIMESTAMPTZ NOT NULL DEFAULT NOW())`.

**Interfaces — Produces (model.go):**
```go
type Option struct { ID, Name, AuthorID, AuthorUsername string; Votes int; CreatedAt time.Time }
type Tally struct { Options []Option; Total int } // Options da mais nova para a mais antiga
type View struct { EndsAt time.Time; Closed bool; Tally; MyVote *string; MySuggestions int; CanModerate bool } // json: ends_at, closed, options, total, my_vote, my_suggestions, can_moderate
var ErrInvalidName, ErrNotFound, ErrClosed, ErrLimit, ErrForbidden, ErrDisabled, ErrNameTaken error
```
**Repository:** `Tally(ctx) (Tally, error)`, `Mine(ctx, userID) (myVote *string, suggestions int, err error)`, `FindByKey(ctx, key) (id string, ok bool, err error)`, `Insert(ctx, name, key, authorID string) (string, error)` (unicidade → `ErrNameTaken`), `CountByAuthor(ctx, userID) (int, error)`, `SetVote(ctx, userID, suggestionID) error` (FK inexistente → `ErrNotFound`), `DeleteVote(ctx, userID) error`, `Delete(ctx, id) error` (`ErrNotFound`), `MarkNotified(ctx, endsAt) (bool, error)` (`INSERT … ON CONFLICT DO NOTHING`, true se inseriu).

- [ ] Teste DB: insere 2 sugestões, 3 votos, troca um voto; `Tally` dá contagens e total certos; `Insert` com key repetida → `ErrNameTaken`; `Delete` derruba os votos; `MarkNotified` true depois false.
- [ ] Rodar (com `TEST_DATABASE_URL` do Docker `concord-postgres`) → FAIL; implementar → PASS; `go test ./internal/platform/database -run TestRepoMigrations` → PASS. Commit.

### Task 3: Serviço (regras, fechamento e aviso)

**Files:** Create `service.go`, `notify.go`, Tests `service_test.go`, `notify_test.go` (store e notifier fakes)

**Interfaces — Produces:**
```go
type Notifier interface { Notify(ctx context.Context, userID, text string) error }
type Publisher interface { BroadcastAll(event []byte) }
func NewService(st store, pub Publisher, endsAt *time.Time, techIDs []string) *Service // endsAt nil = desligada
func (s *Service) WithNotifier(n Notifier) *Service
func (s *Service) View(ctx, userID) (View, error)                 // ErrDisabled
type SuggestResult struct { Outcome string; OptionID string; View View } // Outcome: "added" | "voted_existing"
func (s *Service) Suggest(ctx, userID, raw string) (SuggestResult, error) // ErrClosed, ErrInvalidName, ErrLimit (2)
func (s *Service) Vote(ctx, userID, suggestionID string) (View, error)
func (s *Service) Unvote(ctx, userID string) (View, error)
func (s *Service) Remove(ctx, userID, suggestionID string) (View, error) // ErrForbidden se não é tech
func (s *Service) CloseDue(ctx) error
func (s *Service) Run(ctx)                                         // ticker 1 min chamando CloseDue
func resultMessage(t Tally) string                                 // notify.go, pura
```
Suggest: key existente (ou `ErrNameTaken` na corrida) → `SetVote` nele e `voted_existing`. Toda mudança publica `name_vote:update` com `Tally` + `ends_at` + `closed`. `CloseDue`: desligada ou antes da hora → nada; `MarkNotified(endsAt)` false → nada; true → `resultMessage(Tally)` para cada tech (erro de um não impede os outros; loga) e publica update. `resultMessage`: textos da spec (vencedor com `{v} de {total} votos ({p}%)`, pódio até 3, empate no topo usa o texto de empate; total 0 → "**A votação do nome terminou** sem votos.").

- [ ] Testes: limite de 2; repetido vira voto; corrida `ErrNameTaken` vira voto; fechada → `ErrClosed` em Suggest/Vote/Unvote; Remove por não-tech → `ErrForbidden`; CloseDue manda 1 DM por tech e não repete quando `MarkNotified` false; `resultMessage` vencedor, empate e zero votos (strings exatas).
- [ ] FAIL → implementar → PASS → `node scripts/crap.mjs --files backend/internal/namevote/*.go` ≤ 15. Commit.

### Task 4: Handler, rotas e ligação

**Files:** Create `handler.go`, `routes.go`, Test `handler_test.go`; Create `backend/cmd/wire_namevote.go`; Modify `backend/cmd/wire.go` (chamar `a.wireNameVote()` depois de `wireChangelog`); Modify `backend/cmd/env.go` só se faltar um parser de data (preferir função local `nameVoteEndsAt()` em `wire_namevote.go`: RFC3339, inválida → log e desligada).

Rotas (todas com `authMiddleware`): `GET /name-vote` → 200 View; `POST /name-vote/suggestions {name}` → 201 `{outcome, option_id, view}`; `PUT /name-vote/vote {suggestion_id}` → 200 View; `DELETE /name-vote/vote` → 200 View; `DELETE /name-vote/suggestions/:id` → 200 View. Erros: `ErrDisabled` 404 `disabled`, `ErrClosed` 409 `closed`, `ErrLimit` 409 `limit`, `ErrInvalidName` 400 `invalid_name`, `ErrNotFound` 404 `not_found`, `ErrForbidden` 403 `forbidden`; corpo `{"error": msg, "code": code}` (tabela como `guest/handler.go`).

- [ ] Testes de handler (serviço fake por interface): cada código acima e o 201 do POST.
- [ ] FAIL → implementar → PASS; `go build ./... && go vet ./internal/namevote ./cmd`. Commit.

### Task 5: Frontend — api, lib e store

**Files:** Create `features/namevote/api/nameVote.ts`, `lib/nameVote.ts`, `store/nameVoteStore.ts`, Tests `lib/nameVote.test.ts`, `store/nameVoteStore.test.ts`

**Interfaces — Produces:**
```ts
interface NameOption { id: string; name: string; author_username: string; votes: number; created_at: string }
interface NameVoteView { ends_at: string; closed: boolean; options: NameOption[]; total: number; my_vote: string | null; my_suggestions: number; can_moderate: boolean }
fetchNameVote(): Promise<NameVoteView | null>   // 404 disabled → null
suggestName(name), voteName(id), unvoteName(), removeName(id)
// lib
sortOptions(options, mode: 'top' | 'new'): (NameOption & { rank: number; pct: number })[]
formatDeadlineLong(iso): string  // "15 de dezembro"
formatDeadlineShort(iso): string // "15/12"
optionMeta(o, pct): string       // "por @marina · 33 votos · 28%" ("1 voto")
countLabel(view): string         // "5 nomes · 78 votos"
suggestMessage(outcome, name) / errorMessage(code): string  // textos da spec
dismissKey(endsAt): string       // "salinha:votacao-nome:visto:<ends_at>"
// store (zustand)
useNameVoteStore: { view, sort, open, message, load(), suggest(name), vote(id), unvote(), remove(id), setSort(m), show(), hide(), applyTally(payload) }
```
`applyTally` mescla o evento WS (`options`, `total`, `closed`) mantendo `my_vote`; se `my_vote` não está mais nas opções, vira null. Erro `closed` marca `view.closed = true`.

- [ ] Testes: ordenação (empate por mais antiga), % arredondado e 0 com total 0, datas em pt-BR (fuso fixo no teste), mensagens exatas, `applyTally` zera voto removido, 409 closed fecha.
- [ ] `npx vitest run src/renderer/src/features/namevote` FAIL → implementar → PASS. Commit.

### Task 6: Frontend — modal, gate, card e WS

**Files:** Create `components/NameVoteModal.tsx` (+ `NameVoteList.tsx`, `SuggestNameField.tsx`), `NameVoteGate.tsx`, `NameVoteCard.tsx`, `hooks/useNameVoteEvents.ts` (`onWsEvent` de `shared/api/ws`, tipo `name_vote:update`), Tests `components/NameVote.test.tsx`; Modify `features/updates/components/ReleaseGate.tsx` (prop `idle?: ReactNode`, renderizada quando a view é `none`), `app/App.tsx` (`<ReleaseGate idle={<NameVoteGate />} />`), `features/updates/pages/Changelog.tsx` (`<NameVoteCard />` acima da linha do tempo).

Gate: logado + votação ligada e aberta + `dismissKey` ausente no localStorage → abre; fechar/"Votar depois"/"Pronto" grava a chave. `show()` (card) abre mesmo com a chave. Fechada: o modal mostra o resultado sem campo nem botões de voto; o card some 7 dias depois de `ends_at` (decisão do implementador: só esconder se `closed`).

Layout como o mockup: pílula com ponto verde, título, corpo, campo com contador `n/24`, ordenação em grupo com `aria-pressed`, lista rolável com barra (verde no meu voto), rodapé. Remover sugestão: `IconButton` com lixeira só para `can_moderate`.

- [ ] Testes: abre uma vez e não reabre após fechar; Enter sugere; botão vira "Seu voto" e o rodapé muda; fechada esconde o campo; card abre o modal; evento WS atualiza a contagem.
- [ ] FAIL → implementar → PASS; `yarn typecheck`; `node scripts/check-design.mjs --base origin/develop`. Commit.

### Task 7: Textos fixos, notas e verificação

**Files:** Modify `features/music/lib/bots.ts` (`BOT_DM_NOTICE` → "O Salinha Bot só manda avisos; não dá para responder.") e o teste que o cita, se houver; Create `changelog/pending/2026-11-30-votacao-nome-salinha.md` (Novidades: "Votação do novo nome da Salinha: sugira um nome e vote nos da galera." / Correções: "A tela de Novidades voltou a carregar."); Modify `docs/HOSPEDAGEM.md` (variável `VOTACAO_NOME_ATE` na lista de variáveis do servidor).

- [ ] `node scripts/affected-tests.mjs pr` verde (anotar as falhas fixas do Windows que já existem na develop, se aparecerem).
- [ ] Teste manual local (spec, "Verificação" 2 e 3). Commit.
