# Pedido de entrada em servidor do rank: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** quem vê um servidor não oculto no rank global pede para entrar; quem tem Gerenciar servidor aceita ou recusa (desktop/web e Android).

**Architecture:** domínio novo `backend/internal/joinrequest` com interfaces pequenas para o rank (`serverranking.Service.Listed`), a entrada do membro (`server.Service.Admit`, extraído) e permissões. Eventos pelo `platform/websocket` Hub. Desktop em `features/joinrequests/`, app em `mobile/src/features/joinrequests/`.

**Tech Stack:** Go 1.26 (Gin, pgx), React + Zustand + Tailwind v4 (Vitest), Expo/React Native (Jest).

**Spec:** `docs/superpowers/specs/2026-12-13-pedido-entrada-servidor-design.md`

## Global Constraints

- Branch PR 1: `feat/pedido-entrada-servidor` (de `origin/develop`). Branch PR 2: `feat/pedido-entrada-servidor-app`, criada em cima da do PR 1.
- Migration: `000248_server_join_requests` (up e down; `node scripts/check-migrations.mjs`).
- Recusa: espera de `24 * time.Hour` para pedir de novo. Limite: `10` POSTs de pedido por hora por pessoa.
- Permissão de quem aprova: `permission.ManageServer` / `Perm.MANAGE_SERVER`.
- Sem dependência nova; CRAP ≤ 15; `server/service.go` (422 linhas) sai menor; nada novo em `serverStore`/`chatStore`/`callStore`.
- Design: `Button`/`IconButton`, tokens `text-ds-*`, `focus-ring`, ícones de `shared/ui/icons`; responsivo de 360 px para cima.
- Texto da UI (precisa de aprovação humana antes do commit final; usar exatamente):
  - Botão: `Pedir para entrar` · pendente: `Pedido enviado` + `Cancelar pedido` · recusado: `Pedido recusado. Você pode pedir de novo em {N} h.`
  - Avisos: `Pedido enviado para {servidor}.` · `Você entrou em {servidor}!` · erro: `Não foi possível enviar o pedido.`
  - Seção: `Pedidos de entrada` · vazio: `Nenhum pedido de entrada no momento.` · botões `Aceitar` / `Recusar` · avisos `{nome} entrou no servidor.` / `Pedido de {nome} recusado.`

## Review Focus

- Admin aprova um pedido de quem foi banido depois de pedir: a aprovação falha com 403 `banned` e o pedido vira `declined` (Task 4).
- Dois admins aprovam o mesmo pedido ao mesmo tempo: só um adiciona o membro; o outro recebe 409 (Task 4, `Resolve` só muda o que está `pending`).
- Servidor sai do rank (oculto ou caiu do top 100) com pedidos pendentes: os pendentes continuam aprováveis; pedido novo dá 403 `not_listed` (Task 4).
- Pessoa entra por convite com pedido pendente: `Status` responde `member` e a aprovação devolve 409 `already_member` e fecha o pedido (Task 4).
- Pedido para um id de servidor que não existe ou não está no rank (via API direta): 403 `not_listed`, sem vazar se o servidor existe (Task 4/5).

---

## PR 1: backend + desktop/web

### Task 1: extrair `server.Service.Admit` (commit estrutural)

**Files:**
- Create: `backend/internal/server/admit.go`, `backend/internal/server/admit_test.go`
- Modify: `backend/internal/server/service.go` (`AcceptInvite`, `JoinByCode` passam a chamar `Admit`)

**Interfaces:**
- Produces: `func (s *Service) Admit(ctx context.Context, serverID, userID string) error`. Confere o banimento (`ErrBanned`) e se já é membro (`ErrAlreadyMember`). Depois chama `AddingUserServer(..., "member")`, `previews.forgetServer`, `PublishMemberJoin` e `notifyMemberJoined`. `JoinByCode` continua tratando "já é membro" como sucesso (`errors.Is(err, ErrAlreadyMember)` → segue).

- [ ] Step 1: rode e anote o baseline: `node scripts/crap.mjs --files backend/internal/server/service.go`.
- [ ] Step 2: escreva `TestAdmit_*` no estilo dos testes de `service` existentes (fake ou DB, o que o pacote já usa): banido → `ErrBanned`; membro → `ErrAlreadyMember`; ok → um `PublishMemberJoin` e o hook `onMemberJoined` chamado uma vez.
- [ ] Step 3: `go test ./internal/server -run TestAdmit` → FAIL (`Admit` indefinido).
- [ ] Step 4: implemente `Admit` e troque o miolo de `AcceptInvite` e `JoinByCode`.
- [ ] Step 5: `go test ./internal/server` → PASS (todos, inclusive os de convite).
- [ ] Step 6: commit `refactor(servidores): entrada de membro num lugar só (Admit)`.

### Task 2: `serverranking.Service.Listed`

**Files:** Modify `backend/internal/serverranking/ranking.go`; Test `backend/internal/serverranking/ranking_test.go`

**Interfaces:**
- Produces: `func (s *Service) Listed(ctx context.Context, serverID string) (bool, error)`: true se o servidor está no top em cache (`s.top`) com `show == true`.

- [ ] Step 1: `TestListed`: store fake com A (`show` true), B (`show` false). `Listed(A)` = true, `Listed(B)` = false, `Listed(C fora)` = false; erro do store propaga.
- [ ] Step 2: veja falhar → implemente → `go test ./internal/serverranking` PASS.
- [ ] Step 3: commit `feat(rank): saber se um servidor aparece no rank`.

### Task 3: migration + repositório

**Files:**
- Create: `backend/migrations/000248_server_join_requests.{up,down}.sql`
- Create: `backend/internal/joinrequest/model.go`, `repository.go`, `repository_db_test.go`

**Interfaces:**
- Tabela `server_join_requests(id UUID PK DEFAULT gen_random_uuid(), server_id UUID NOT NULL REFERENCES servers ON DELETE CASCADE, user_id UUID NOT NULL REFERENCES users ON DELETE CASCADE, status TEXT NOT NULL CHECK (status IN ('pending','approved','declined','cancelled')), created_at TIMESTAMPTZ NOT NULL DEFAULT now(), resolved_at TIMESTAMPTZ, resolved_by UUID REFERENCES users ON DELETE SET NULL)`. Índice único parcial `(server_id, user_id) WHERE status = 'pending'` e índice `(server_id) WHERE status = 'pending'`. Antes, confira o tipo dos ids em `servers`/`users` nas migrations antigas.
- `model.go`:
  ```go
  type Request struct { ID, ServerID, UserID, Status string; CreatedAt time.Time }
  type Pending struct { ID string `json:"id"`; UserID string `json:"user_id"`; Username string `json:"username"`; DisplayName string `json:"display_name"`; AvatarURL *string `json:"avatar_url"`; CreatedAt time.Time `json:"created_at"` }
  type State string // "none" | "pending" | "declined" | "member" | "banned" | "unavailable"
  type Status struct { State State `json:"state"`; RetryAt *time.Time `json:"retry_at,omitempty"` }
  var ErrNotFound, ErrNotPending, ErrNotListed, ErrCooldown, ErrAlreadyMember, ErrBanned = errors.New(...)
  ```
- `Repository` (pgxpool): `FindPending(ctx, serverID, userID) (*Request, error)` (nil, nil quando não há) · `LastDeclinedAt(ctx, serverID, userID) (*time.Time, error)` · `Create(ctx, serverID, userID) (*Request, error)` (`ON CONFLICT ... DO NOTHING` e relê o pendente) · `Cancel(ctx, serverID, userID) (bool, error)` · `ListPending(ctx, serverID) ([]Pending, error)` (JOIN users, mais antigo primeiro) · `FindByID(ctx, id) (*Request, error)` (`ErrNotFound`) · `Resolve(ctx, id, status, actorID string) (bool, error)` (`UPDATE ... WHERE id=$1 AND status='pending'`; false se não mudou).

- [ ] Step 1: `repository_db_test.go` (usa `TEST_DATABASE_URL` como os outros `_db_test`): Create duas vezes → mesmo id; Resolve duas vezes → true e depois false; Cancel → FindPending nil; LastDeclinedAt depois de recusar.
- [ ] Step 2: FAIL → migration + repositório → PASS (`go test ./internal/joinrequest -run DB`).
- [ ] Step 3: commit `feat(servidores): tabela de pedidos de entrada`.

### Task 4: serviço `joinrequest.Service`

**Files:** Create `backend/internal/joinrequest/service.go`, `service_test.go`

**Interfaces:**
- Consumes: `Listed` (Task 2), `Admit` (Task 1), `server.Repository.IsMember/IsBanned`.
- Produces:
  ```go
  type store interface { /* os métodos do Repository da Task 3 */ }
  type Membership interface { IsMember(ctx, serverID, userID string) (bool, error); IsBanned(ctx, serverID, userID string) (bool, error) }
  type Admitter interface { Admit(ctx context.Context, serverID, userID string) error }
  type Listing interface { Listed(ctx context.Context, serverID string) (bool, error) }
  type Publisher interface { PublishJoinRequestsChanged(serverID string); PublishJoinRequestResolved(userID, serverID string, approved bool) }
  const DeclineCooldown = 24 * time.Hour
  func NewService(store store, members Membership, admit Admitter, listing Listing, pub Publisher) *Service // now = time.Now
  func (s *Service) Status(ctx, serverID, userID string) (Status, error)
  func (s *Service) Request(ctx, serverID, userID string) (Status, error)
  func (s *Service) Cancel(ctx, serverID, userID string) error
  func (s *Service) ListPending(ctx, serverID string) ([]Pending, error)
  func (s *Service) Approve(ctx, serverID, requestID, actorID string) error
  func (s *Service) Decline(ctx, serverID, requestID, actorID string) error
  ```
- `Status`: membro → `member`; banido → `banned`; pendente → `pending`; recusado há menos de 24 h → `declined` com `RetryAt`; não listado → `unavailable`; senão `none`.
- `Request`: membro → `ErrAlreadyMember`; banido → `ErrBanned`; pendente já existe → devolve `pending` sem publicar; cooldown → `ErrCooldown`; não listado → `ErrNotListed`; ok → `Create` + `PublishJoinRequestsChanged`.
- `Approve`: pedido de outro servidor → `ErrNotFound`; `Resolve(approved)` false → `ErrNotPending`; depois `Admit`. Com `server.ErrBanned`: volta o pedido para `declined` e devolve `ErrBanned`. Com `ErrAlreadyMember`: o pedido fica como `approved`, sem erro. Publica changed + resolved(true).
- `Decline`: `Resolve(declined)` + changed + resolved(false).

- [ ] Step 1: testes com fakes, um por regra acima, mais os da Review Focus: banido entre pedir e aprovar; `Resolve` false na segunda aprovação → `ErrNotPending` sem `Admit`; servidor fora do rank com pendente → `Approve` ok e `Request` novo `ErrNotListed`; já membro → `Status` `member`.
- [ ] Step 2: FAIL → implementação → `go test ./internal/joinrequest` PASS; `node scripts/crap.mjs --files backend/internal/joinrequest/service.go` ≤ 15.
- [ ] Step 3: commit `feat(servidores): regras do pedido de entrada`.

### Task 5: handler, rotas, Hub e ligação

**Files:**
- Create: `backend/internal/joinrequest/handler.go`, `handler_test.go`, `routes.go`
- Create: `backend/internal/platform/websocket/join_request_events.go` (+ `_test.go`)
- Create: `backend/cmd/wire_join_requests.go`; Modify: o lugar onde os `wire*` são chamados (`cmd/wire.go`) e `wire_server_ranking.go`, para expor o `*serverranking.Service` (campo no `app`).

**Interfaces:**
- Rotas (auth em todas):
  - `GET /servers/:id/join-request` → 200 `Status`.
  - `POST /servers/:id/join-request` (`requireVerified`, `ratelimit.ByUser(ratelimit.New(10, time.Hour, 10000), "too many requests")`) → 201 `Status`.
  - `DELETE /servers/:id/join-request` → 204.
  - `GET /servers/:id/join-requests` (ManageServer) → 200 `[]Pending`.
  - `POST /servers/:id/join-requests/:requestId/approve|decline` (ManageServer) → 204.
- Erros → HTTP, com `code`: `ErrNotListed` 403 `not_listed` · `ErrBanned` 403 `banned` · `ErrAlreadyMember` 409 `already_member` · `ErrNotPending` 409 `not_pending` · `ErrNotFound` 404 · `ErrCooldown` 429 `cooldown` com `retry_at`. Permissão via `permission.HTTPError`, como `serverranking/handler.go`. id inválido (não UUID) → 400.
- Hub: `PublishJoinRequestsChanged(serverID)` → `server:join_requests` `{server_id}` na sala `server:<id>`, filtrado por `permission.ManageServer` (copie `PublishInviteCode`). `PublishJoinRequestResolved(userID, serverID, approved)` → `SendToUser` com `join_request:resolved` `{server_id, approved}`.

- [ ] Step 1: `handler_test.go` com httptest e fakes: mapeamento de cada erro (status + code), 403 sem ManageServer na lista/aprovar, 400 com id inválido. Hub: teste do filtro como os de `permission_events_test.go`.
- [ ] Step 2: FAIL → implementação → `go build ./... && go vet ./... && go test ./internal/joinrequest ./internal/platform/websocket ./cmd` PASS.
- [ ] Step 3: commit `feat(servidores): rotas e eventos do pedido de entrada`.

### Task 6: desktop: api, store e eventos

**Files** (em `frontend/src/renderer/src/features/joinrequests/`):
- `api/joinRequests.ts`: `fetchJoinStatus(serverId)`, `sendJoinRequest(serverId)`, `cancelJoinRequest(serverId)`, `fetchPendingRequests(serverId)`, `approveJoinRequest(serverId, id)`, `declineJoinRequest(serverId, id)`. Tipos `JoinState`, `JoinStatus {state; retry_at?}` e `PendingJoinRequest` (espelhos do Go).
- `lib/joinStatus.ts` + test: `joinStatusText(status, now): string | null` (copy da constraint; `{N}` = horas arredondadas para cima, mínimo 1) e `canRequest(status)` (`none` só).
- `store/joinRequestsStore.ts` + test: `pending: Record<string, PendingJoinRequest[]>`, `load(serverId)`, `approve(serverId, id)`, `decline(serverId, id)` (tiram da lista na hora).
- `lib/joinRequestsEventsStart.ts` + test: `startJoinRequestsEvents()` com `onWsEvent`. `server:join_requests` → `load` se o servidor já está em `pending`. `join_request:resolved` aprovado → `useServerStore.getState().fetchServers()` + toast `Você entrou em {servidor}!`, com o nome tirado da lista recém-carregada. Ligar em `main.tsx` ao lado de `startPluginsEvents()`; tipos novos em `WsEventType` (`shared/api/ws.ts`).

- [ ] Step 1: testes de `lib` e store (Vitest) → FAIL → implementação → `node scripts/affected-tests.mjs loop` PASS.
- [ ] Step 2: commit `feat(servidores): pedidos de entrada no app (estado e eventos)`.

### Task 7: desktop: botão no Perfil do servidor

**Files:** Create `features/joinrequests/components/JoinRequestAction.tsx` (+ test); Modify `features/serverprofile/components/ServerCardHost.tsx` (renderiza `<JoinRequestAction serverId />` debaixo do cartão quando `state.status === 'ready'`).

**Interfaces:** consome a Task 6. O estado local vem de `fetchJoinStatus` ao montar. `none` → `Button` `Pedir para entrar` (largura cheia em < 640 px); `pending` → texto `Pedido enviado` + `Button variant="ghost"` `Cancelar pedido`; `declined` → `joinStatusText`; `member`/`banned`/`unavailable`/erro → nada. Depois de pedir, mostra o toast. Em erro, usa `actionErrorMessage(err, 'Não foi possível enviar o pedido.')`.

- [ ] Step 1: teste (Testing Library) dos quatro estados + clique em pedir/cancelar com a api mockada → FAIL → implementação → PASS.
- [ ] Step 2: commit `feat(servidores): pedir para entrar pelo perfil do servidor`.

### Task 8: desktop: seção "Pedidos de entrada"

**Files:**
- Create `features/joinrequests/components/JoinRequestsSection.tsx` (+ test), no molde de `servers/components/BansSection.tsx`: skeleton, erro com "Tentar de novo", vazio, lista com `Avatar`, nome e `Aceitar`/`Recusar`. Em < 640 px os botões quebram para baixo do nome.
- Modify `servers/lib/serverSettingsNav.ts` (+ test): `'join-requests'` com label `Pedidos de entrada` e `anyOf: Perm.MANAGE_SERVER`, logo depois de `bans`.
- Modify `servers/components/ServerSettingsScreen.tsx` (`SECTION_VIEW['join-requests'] = JoinRequestsSection`) e `ServerSettingsNav.tsx`: prop opcional `badges?: Partial<Record<ServerSettingsSectionId, number>>`, com a contagem num selo ao lado do label (com `aria-label` "{n} pendentes"). A tela passa `pending[serverId].length` e chama `load` ao abrir, quando tem MANAGE_SERVER.

- [ ] Step 1: testes da seção (lista, aceitar tira da lista, erro) e do nav (seção visível só com MANAGE_SERVER) → FAIL → implementação → PASS.
- [ ] Step 2: responsivo 360/768/1280 (Seção + cartão) e skill `web-design-guidelines` nos arquivos de UI.
- [ ] Step 3: commit `feat(servidores): aprovar pedidos de entrada nas configurações`.

### Task 9: verificação do PR 1

- [ ] `node scripts/affected-tests.mjs pr` verde (saída guardada), CRAP antes/depois e linhas de `service.go` menores.
- [ ] Revisão (`superpowers:requesting-code-review`), mostrar os textos ao usuário para aprovação e **pedir confirmação** antes de push/PR (base `develop`, `feat(servidores): pedir para entrar em servidor do rank`, `Closes #783` só no PR 2).

## PR 2: Android (`mobile/`)

### Task 10: app: api, lógica, store e eventos

**Files** (`mobile/src/features/joinrequests/`): `api/joinRequests.ts`, `lib/joinStatus.ts` (+ test), `store/joinRequestsStore.ts` (+ test), `hooks/useJoinRequestsSync.ts` (`onWsEvent`, como `useAvisosSync`; aprovado → `useServersStore.getState().load()` + toast do app). São cópias adaptadas da Task 6, com o comentário "Cópia do desktop (...): mantenha os dois iguais". Montar o hook onde `useAvisosSync` é montado.

- [ ] Testes (Jest) → FAIL → implementação → `cd mobile && yarn typecheck && yarn test` PASS → commit `feat(mobile): pedidos de entrada (estado e eventos)`.

### Task 11: app: tocar no servidor do rank

**Files:** Modify `mobile/src/features/ranking/components/ServerRankingList.tsx` (`Row` e `Podium` viram `Pressable` quando `!entry.hidden && !entry.is_member`, com `accessibilityRole="button"` e área mínima `MIN_TOUCH`). Create `mobile/src/features/joinrequests/components/JoinRequestSheet.tsx` (+ test): modal/folha com ícone, nome, membros e o mesmo rodapé de estados da Task 7.

- [ ] Teste: tocar numa linha visível abre a folha; oculto e meu não abrem; estados do rodapé → FAIL → implementação → PASS → commit `feat(mobile): pedir para entrar pelo rank`.

### Task 12: app: seção nas configurações + verificação

**Files:** Modify `mobile/src/features/servers/lib/serverSettingsNav.ts` (igual à Task 8) e `components/settings/ServerSettingsSectionScreen.tsx`/`ServerSettingsHome.tsx` (rota da seção + contagem). Create `mobile/src/features/joinrequests/components/JoinRequestsSection.tsx` (+ test) no molde de `settings/BansSection.tsx`.

- [ ] Testes → FAIL → implementação → PASS → commit `feat(mobile): aprovar pedidos de entrada`.
- [ ] `node scripts/affected-tests.mjs pr` verde; confirmação antes de push/PR (`feat(mobile): pedir para entrar em servidor do rank`, `Closes #783`).
