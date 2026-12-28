# Plano — Painel de Eventos de XP no Painel do time

- **Spec:** [2026-12-27-painel-eventos-xp-design.md](../specs/2026-12-27-painel-eventos-xp-design.md)
- **Base:** `origin/develop`
- **Branch sugerida:** `feat/painel-eventos-xp` (criar worktree/branch isolada via `superpowers:using-git-worktrees` antes da primeira edição)
- **ADR:** sem ADR novo; apenas Adendo curto em [docs/adr/0090-eventos-de-xp-sorteados.md](../../adr/0090-eventos-de-xp-sorteados.md)
- **Migrations:** nenhuma (`xp_events` em `000241` e `admin_audit_log` em `000251` já atendem)

## Baseline obrigatório (antes da 1ª edição)

```bash
node scripts/crap.mjs --files \
  backend/internal/xpevent/service.go \
  backend/internal/xpevent/draw.go \
  backend/internal/xpevent/next.go \
  backend/internal/xpevent/handler.go \
  backend/internal/xpevent/repository.go \
  frontend/src/renderer/src/features/admin/lib/adminTabs.tsx \
  frontend/src/renderer/src/features/admin/lib/teamTools.ts \
  frontend/src/renderer/src/features/admin/components/overview/TeamTools.tsx \
  frontend/src/renderer/src/features/admin/lib/auditLabels.ts
```

Nenhum arquivo tocado ultrapassa 400 linhas hoje (o maior é `backend/internal/xpevent/service.go`, com 215 linhas). As responsabilidades novas entram em arquivos próprios (`manage.go`, `audit.go`, `admin_handler.go` e subcomponentes em `features/xpEvents/components/admin/`), mantendo funções com CRAP ≤ 15.

---

## Tarefas (TDD: teste falhando → código mínimo → verde → refatorar)

### Tarefa 1 — Backend: modelo, duração máxima, sobreposição e `next` com manuais futuros

- **Arquivos:**
  - `backend/internal/xpevent/model.go`
  - `backend/internal/xpevent/draw.go`
  - `backend/internal/xpevent/next.go`
  - `backend/internal/xpevent/draw_test.go`
  - `backend/internal/xpevent/next_test.go`
- **Testes primeiro:**
  - `maxDuration`: `24h` para qualquer evento manual; `48h` para `!manual && kind == KindWeekend`; `24h` para os demais sorteados.
  - `overlaps`: janelas encostadas (`a.EndsAt == b.StartsAt`) **não** colidem; sobreposição parcial ou contida colide.
  - `DrawAvoiding`: pula dias que colidem com evento em `existing` (além de feriados).
  - `Service.next`: passa a retornar evento `Manual` futuro quando ele começa antes do sorteado e do próximo feriado.
- **Implementação mínima:**
  - Adicionar `AdminEvent`, `AdminOverview`, `ScheduleInput`, `RescheduleInput`, `maxDuration(kind Kind, manual bool) time.Duration` e `overlaps(a, b Event) bool` em `model.go` (mantendo `Event.Manual` com `json:"-"` no contrato público).
  - Adicionar `DrawAvoiding(r RNG, earliest time.Time, loc *time.Location, existing []Event) Event` em `draw.go`, fazendo `Draw` delegar para `DrawAvoiding(r, earliest, loc, nil)`.
  - Remover o filtro `e.Manual` de `Service.next` em `next.go` (manter `!e.StartsAt.After(now)`).
- **Verificação:** `go test ./internal/xpevent -run "TestDraw|TestNext"` (ou `node scripts/affected-tests.mjs loop`).

### Tarefa 2 — Backend: repositório para gestão e histórico

- **Arquivos:**
  - `backend/internal/xpevent/repository.go`
  - `backend/internal/xpevent/repository_db_test.go`
  - `backend/internal/xpevent/service_test.go` (atualizar `fakeStore`)
- **Testes primeiro:**
  - `FindByID` retorna evento incluindo `CancelledAt` (e `nil, nil` quando não existe).
  - `Update` atualiza `kind`, `percent`, `starts_at`, `ends_at` somente onde `cancelled_at IS NULL`.
  - `History` retorna eventos com `ends_at <= now OR cancelled_at IS NOT NULL`, ordenados por `starts_at DESC`, respeitando `limit`.
  - `LatestNonCancelledDrawn` ignora cancelados e manuais; `LatestStartedDrawn` retorna o último sorteado com `starts_at <= now` (cancelado ou não) para servir de âncora do `minGap`.
- **Implementação mínima:**
  - Adicionar os 5 métodos em `Repository` com helper de scan para `AdminEvent` / `Event` (sem duplicar SQL).
  - Atualizar a interface `store` em `service.go` (ou declarar junto da tarefa 3) e o `fakeStore` nos testes.
- **Verificação:** `go test ./internal/xpevent -run TestDB` (quando houver Postgres disponível) e `go test ./internal/xpevent`.

### Tarefa 3 — Backend: serviço de gestão, colisão, re-sorteio e auditoria

- **Arquivos:**
  - `backend/internal/xpevent/audit.go` (novo)
  - `backend/internal/xpevent/manage.go` (novo)
  - `backend/internal/xpevent/manage_test.go` (novo)
  - `backend/internal/xpevent/service.go`
  - `backend/internal/xpevent/service_test.go`
- **Testes primeiro:**
  - `Schedule`:
    - `starts_at` zero inicia em `now`; `starts_at` no passado retorna `ErrInvalid`.
    - `kind == KindFeriado`, `minutes <= 0` ou `minutes > 24*60` retornam `ErrInvalid`.
    - colisão com feriado nacional ou com evento pendente (sorteado ou manual) retorna `ErrConflict`.
    - sucesso insere `manual = true`, grava auditoria `xp_event.agendar`, atualiza `pending` e faz broadcast `xp:event`.
  - `Reschedule`:
    - evento inexistente/cancelado → `ErrNotFound`; feriado (`id == 0`) → `ErrHoliday`; já iniciado/encerrado → `ErrNotEditable`.
    - `starts_at` no passado/agora ou `kind` inválido → `ErrInvalid`.
    - permite até `48h` para sorteado `weekend` e até `24h` nos demais.
    - permite encurtar abaixo de `minGap` de 10 dias em relação ao sorteado anterior.
    - colisão com feriado ou outro evento pendente (ignorando o próprio `id`) → `ErrConflict`.
    - sucesso atualiza no banco, grava auditoria `xp_event.alterar` (com `antes` e `depois`) e dispara `tick`.
  - `CancelByID`:
    - `id == 0` → `ErrHoliday`; inexistente/cancelado → `ErrNotFound`; já encerrado → `ErrNotEditable`.
    - cancelar sorteado **futuro** aciona novo sorteio imediato no `Refresh` (sem ficar sem próximo sorteado) e respeita `minGap` a partir do último sorteado já iniciado (ou `now`).
    - cancelar evento manual grava auditoria `xp_event.cancelar` e não mexe na âncora do sorteio automático.
  - `Refresh`: chama `DrawAvoiding` passando `pending` para não sortear em cima de manual agendado.
  - `eventKey`: inclui `EndsAt.Unix()` para emitir WS `xp:event` quando apenas a duração do próximo mudar.
  - `AdminOverview`: devolve `{ active, upcoming, next_holiday, history }` (com `history` limitado a 30).
  - **Armadilha prevista:** atualizar `TestCurrentPrioridade` em `service_test.go` — antes ele chamava `Start` no Natal; como `Start` agora bloqueia colisão com feriado (`ErrConflict`), testar a prioridade de `current()` injetando eventos em memória e testar `ErrConflict` no `Start` durante feriado.
- **Implementação mínima:**
  - `audit.go`: interface `auditor`, `WithAudit(a auditor) *Service` e helpers para `xp_event.agendar`, `xp_event.alterar`, `xp_event.cancelar` (falha de auditoria apenas loga, como em `internal/comunicado/audit.go`).
  - `manage.go`: sentinelas `ErrConflict`, `ErrNotFound`, `ErrNotEditable`; `AdminOverview`, `Schedule`, `Reschedule`, `CancelByID` e checagem de colisão (`checkConflict`) serializados por `tickMu`.
  - `service.go`: ajustar `Refresh`, `eventKey` e delegar `Start` / `CancelActive` para `Schedule` / `CancelByID` preservando assinatura ou passando `actorID` por helper.
- **Verificação:** `go test ./internal/xpevent/...`.

### Tarefa 4 — Backend: handler/rotas `/api/admin/xp-events` e wiring

- **Arquivos:**
  - `backend/internal/xpevent/admin_handler.go` (novo)
  - `backend/internal/xpevent/admin_handler_test.go` (novo)
  - `backend/internal/xpevent/handler.go`
  - `backend/internal/xpevent/handler_test.go`
  - `backend/internal/xpevent/routes.go`
  - `backend/cmd/wire_xp_events.go`
- **Testes primeiro:**
  - `GET /api/admin/xp-events` → `200` com `AdminOverview`.
  - `POST /api/admin/xp-events` → `201` (aceita `starts_at` opcional); JSON inválido ou `ErrInvalid` → `400`; `ErrConflict` → `409`.
  - `PATCH /api/admin/xp-events/:id` → `200`; id inválido → `400`; `ErrNotFound` → `404`; `ErrConflict`/`ErrHoliday`/`ErrNotEditable` → `409`.
  - `DELETE /api/admin/xp-events/:id` → `204`; id inválido → `400`; `ErrNotFound` → `404`; `ErrHoliday`/`ErrNotEditable` → `409`.
  - `Start` / `Cancel` legados passam `c.GetString("userID")` para auditoria e traduzem `ErrConflict` → `409`.
- **Implementação mínima:**
  - Criar `AdminHandler` e `AdminRoutes(router, h, authMiddleware, requireTeam)`.
  - Expandir `httpErrors` em `handler.go` (`ErrConflict`, `ErrNotFound`, `ErrNotEditable`).
  - Em `cmd/wire_xp_events.go`, ligar `.WithAudit(admin.NewAuditLog(a.db))` e registrar `AdminRoutes` com `admin.RequireTeam(admin.NewTeam(envList("TECH_TEAM_USER_IDS")))`.
- **Verificação:** `go test ./internal/xpevent/...` e `go test ./cmd -run TestDBTabelaDaAPI`.

### Tarefa 5 — Docs: Adendo no ADR 0090

- **Arquivos:**
  - `docs/adr/0090-eventos-de-xp-sorteados.md`
- **Ação:** adicionar seção `## Adendo (2026-12-27): gestão no Painel do time`, resumindo as rotas `/api/admin/xp-events`, o agendamento/edição sem `minGap` na alteração, o re-sorteio ao cancelar sorteado futuro, a inclusão de manuais futuros no `next` e a auditoria em `admin_audit_log`.

### Tarefa 6 — Frontend: lógica pura e cliente API do admin

- **Arquivos:**
  - `frontend/src/renderer/src/features/xpEvents/lib/xpEventsAdmin.ts` (novo)
  - `frontend/src/renderer/src/features/xpEvents/lib/xpEventsAdmin.test.ts` (novo)
  - `frontend/src/renderer/src/features/xpEvents/api/xpEventsAdmin.ts` (novo)
- **Testes primeiro:**
  - parsing seguro de `AdminOverview` (campos inválidos viram `null` / `[]`).
  - `maxDurationMinutes(kind, manual)`: `1440` para manual e não-`weekend`; `2880` para sorteado `weekend`.
  - validação do formulário: modo `agora` vs. `agendar` (exige data futura), tipo permitido, duração dentro do limite.
  - conversão `datetime-local` ↔ ISO reaproveitando `toLocalInput` / `fromLocalInput` de `features/events/lib/eventTime.ts`.
  - formatação de duração (`30 min`, `2 h`, `2 h 30 min`, `2 d`) e mapeamento de erro `409` para a mensagem amigável de colisão.
- **Implementação mínima:** criar `xpEventsAdmin.ts` (puro) e `api/xpEventsAdmin.ts` usando `request` de `shared/api/client`.
- **Verificação:** `npx vitest run src/renderer/src/features/xpEvents/lib/xpEventsAdmin.test.ts` (em `frontend/`).

### Tarefa 7 — Frontend: hook e componentes da aba `Eventos de XP`

- **Arquivos (todos novos em `frontend/src/renderer/src/features/xpEvents/`):**
  - `hooks/useXpEventsAdmin.ts`
  - `components/admin/ActiveEventCard.tsx`
  - `components/admin/UpcomingEventsList.tsx`
  - `components/admin/XpEventFormModal.tsx`
  - `components/admin/XpEventCancelModal.tsx`
  - `components/admin/XpEventHistory.tsx`
  - `components/admin/XpEventsAdminTab.tsx`
  - Testes ao lado (`XpEventsAdminTab.test.tsx`, `XpEventFormModal.test.tsx`, `XpEventHistory.test.tsx`)
- **Regras obrigatórias de UI:**
  - Usar apenas ícones SVG de `shared/ui/icons` (reaproveitando `XP_EVENT_ICONS`), `Button`, `Modal`, `Input`, `SectionHeader`, `Loading`/`LoadError` (se extraído ou seguindo `features/admin/components/LoadNotice.tsx`), tokens de cor, escala `text-ds-*`, foco `focus-ring`.
  - Responsivo 360 / 768 / 1280 px: `grid-cols-1 md:grid-cols-2` para Ativo + Próximo feriado; botões sempre visíveis com alvo ≥ 40 px; histórico em cartões (`lg:hidden`) e tabela (`hidden lg:block`).
  - `useXpEventsAdmin` observa mudanças relevantes no `useXpEventStore` (`active`/`next`) para recarregar o painel quando o WS `xp:event` chegar.
  - Textos exatos da seção "Textos de UI" da spec.
- **Testes primeiro:** renderização de estado vazio, ativo com `Encerrar agora`, próximos com selos `Manual`/`Sorteado`, histórico em cartão e tabela, abertura do modal em criação/edição e textos corretos do modal de cancelamento para cada cenário (ativo, manual futuro, sorteado futuro).
- **Verificação:** `npx vitest run src/renderer/src/features/xpEvents` (em `frontend/`).

### Tarefa 8 — Frontend: integração no Painel do time

- **Arquivos:**
  - `frontend/src/renderer/src/features/admin/lib/adminTabs.tsx`
  - `frontend/src/renderer/src/features/admin/lib/teamTools.ts`
  - `frontend/src/renderer/src/features/admin/components/overview/TeamTools.tsx`
  - `frontend/src/renderer/src/features/admin/lib/auditLabels.ts`
  - `frontend/src/renderer/src/features/admin/lib/adminTabs.test.ts` (conferir se precisa de ajuste; hoje não trava a lista)
  - `frontend/src/renderer/src/features/admin/lib/teamTools.test.ts`
  - `frontend/src/renderer/src/features/admin/lib/auditLabels.test.ts`
  - `frontend/src/renderer/src/features/admin/pages/AdminPage.test.tsx`
- **Testes primeiro:**
  - `ADMIN_TABS` contém `eventos-xp` logo após `desempenho`.
  - `API_ONLY_TOOLS` não contém mais `Eventos de XP`; `TeamTools` omite o título `"Só pela API, ainda sem tela"` quando a lista está vazia.
  - `auditLabels` traduz `xp_event.agendar`, `xp_event.alterar`, `xp_event.cancelar` e `evento_xp`.
  - `AdminPage` seleciona `Eventos de XP` em `/admin/eventos-xp`.
- **Implementação mínima:** editar os 4 arquivos de produção.
- **Verificação:** `npx vitest run src/renderer/src/features/admin` (em `frontend/`).

### Tarefa 9 — Verificação final, UI responsiva e revisão pré-PR

1. Rodar `node scripts/affected-tests.mjs pr` (testes afetados, `go vet`, `typecheck`, `check-structure.mjs`, `check-design.mjs` e `crap.mjs` — garantir CRAP ≤ 15 em toda função tocada).
2. Rodar a skill `web-design-guidelines` nos `.tsx` criados/alterados.
3. Validar visualmente no `yarn dev:web` em **360 px**, **768 px** e **1280 px** (incluindo navegação por teclado e fluxo ponta a ponta descrito na spec).
4. Solicitar code review em subagente com contexto limpo (`superpowers:requesting-code-review`) contra a spec e este plano.
5. Pedir confirmação humana antes de push e abertura do PR para `develop` (título `feat(xp-events): painel de gerenciamento no /admin`, sem atribuição de IA em commits/PR).

---

## Armadilhas conhecidas (pitfalls)

- **`TestCurrentPrioridade` em `service_test.go`:** testa `Start` durante o Natal; com o bloqueio de colisão, esse teste precisa ser separado em (a) prioridade de `current()` em memória e (b) `Start` retornando `ErrConflict` no feriado.
- **`LatestDrawn` inclui cancelados:** se `Refresh` continuar usando apenas `LatestDrawn`, cancelar o sorteado futuro impede o re-sorteio. Separar claramente `LatestNonCancelledDrawn` ("há sorteado futuro vivo?") de `LatestStartedDrawn` ("qual a âncora do `minGap`?").
- **`eventKey` sem `EndsAt`:** alterar apenas a duração de um evento futuro não emitiria o broadcast `xp:event` no WebSocket. Incluir `EndsAt.Unix()` na chave.
- **`Event.Manual` tem `json:"-"`:** não expor `Manual` no payload público `GET /api/xp-events/active`; usar `AdminEvent` exclusivamente em `/api/admin/xp-events`.
- **Concorrência (`tickMu`):** manter `Schedule`, `Reschedule` e `CancelByID` serializados pelo mesmo `tickMu` do `Refresh` para evitar sorteio duplicado ou checagem de colisão defasada.
- **Checkout CRLF no Windows:** não rodar `prettier --write` nem `gofmt -w` no repositório inteiro; formatar apenas os arquivos criados ou alterados.
- **`check-design.mjs`:** nunca usar `×`, `•`, setas ou emojis como ícone/decoração em JSX; usar apenas ícones de `shared/ui/icons`.
