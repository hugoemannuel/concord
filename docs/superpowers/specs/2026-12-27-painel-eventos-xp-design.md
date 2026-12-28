# Painel de Eventos de XP no Painel do time

- **Status:** proposta (aguardando revisão e aprovação dos textos de UI)
- **Data:** 2026-12-27
- **Área:** `backend/internal/xpevent`, `frontend/src/renderer/src/features/xpEvents`, `frontend/src/renderer/src/features/admin`
- **Referências:** [ADR 0090 — Eventos de XP sorteados](../../adr/0090-eventos-de-xp-sorteados.md), [ADR 0097 — Painel do time em `/admin`](../../adr/0097-painel-do-time-em-admin.md), [ADR 0098 — Comunicados e apoio no painel do time](../../adr/0098-comunicados-e-apoio-no-painel-do-time.md)

## Objetivo

Transformar o controle de Eventos de XP (hoje listado em "Só pela API, ainda sem tela" na Visão geral do `/admin`) em uma nova aba **`Eventos de XP`** (`/admin/eventos-xp`), posicionada logo após **Desempenho** no Painel do time.

Com essa tela, o time tech (`TECH_TEAM_USER_IDS`) consegue:

- visualizar o evento ativo agora, os próximos eventos (sorteado e manuais agendados), o próximo feriado nacional (3x) e o histórico recente;
- disparar um evento imediato ou agendar um evento manual em data/hora futura;
- alterar data/horário, tipo e duração de eventos futuros (incluindo o próximo evento sorteado);
- encerrar o evento ativo ou cancelar eventos futuros agendados.

A rotina automática de sorteio (cerca de 2 eventos por mês, intervalo mínimo de 10 dias e desvio de feriados) e os feriados nacionais 3x continuam funcionando exatamente como hoje ([ADR 0090](../../adr/0090-eventos-de-xp-sorteados.md)).

## Decisões (com o porquê)

1. **Acesso e navegação**
   - Nova entrada no registro `ADMIN_TABS` (`features/admin/lib/adminTabs.tsx`) logo após `Desempenho`: id `eventos-xp`, rótulo `Eventos de XP`, rota `/admin/eventos-xp`.
   - Protegida no backend por `admin.RequireTeam` (`TECH_TEAM_USER_IDS`), respondendo `404` para quem não é do time — mesmo padrão de segurança do [ADR 0097](../../adr/0097-painel-do-time-em-admin.md).
   - Na Visão geral do `/admin`, o item `Eventos de XP` sai de `API_ONLY_TOOLS` (`features/admin/lib/teamTools.ts`). O componente `TeamTools.tsx` só exibe o subtítulo `"Só pela API, ainda sem tela"` e sua lista quando `API_ONLY_TOOLS.length > 0`, evitando título órfão.

2. **Disparo imediato e agendamento manual (`POST /api/admin/xp-events`)**
   - Aceita qualquer um dos 5 tipos permitidos (`weekend`, `happy_hour`, `madrugada`, `surpresa`, `maratona`), nunca `feriado`.
   - Multiplicador fixo do tipo (**2x / 200%**).
   - Duração entre **1 min e 24 h** (`maxManual = 24 * time.Hour`), mantendo a regra atual da API. Na UI, presets rápidos facilitam o preenchimento: `30 min`, `1 h`, `2 h`, `3 h`, `4 h`, `12 h`, `24 h` (além de valor numérico em minutos).
   - `starts_at` omitido inicia imediatamente (`now`). Quando informado, não pode estar no passado (`!starts_at.Before(now)`).

3. **Alterar evento futuro (`PATCH /api/admin/xp-events/:id`)**
   - Disponível apenas para eventos **futuros** (`starts_at > now`) e não cancelados — tanto manuais agendados quanto o próximo evento sorteado.
   - Permite alterar `kind` (entre os 5 tipos aleatórios), `starts_at` (estritamente no futuro: `starts_at.After(now)`) e `minutes` (duração).
   - Limite de duração na edição: **até 48 h** quando `!manual && kind == weekend` (preservando a janela natural de fim de semana do sorteado) e **até 24 h** nos demais casos.
   - **Sem exigência de `minGap` na edição:** o time pode mover o próximo sorteado para qualquer data futura livre; o `minGap` de 10 dias continua valendo normalmente para o *próximo sorteio automático* gerado depois dele.
   - Eventos já em andamento, encerrados, cancelados ou feriados nacionais (`id == 0`) não podem ser editados (`409 Conflict` / `ErrNotEditable` ou `ErrHoliday`).

4. **Cancelamento e preservação do sorteio automático (`DELETE /api/admin/xp-events/:id`)**
   - Cancela um evento ativo ou futuro pelo `id` (`cancelled_at = NOW()`). Feriado nacional não se cancela (`409 Conflict` / `ErrHoliday`).
   - Se o cancelado for um **sorteado futuro** (`!manual && starts_at > now`), o serviço dispara imediatamente um novo sorteio para substituí-lo no `Refresh`. A âncora do `minGap` usa o último sorteado já iniciado (ou `now` se não houver), evitando que o cancelamento congele o agendamento automático.
   - Se o cancelado for um **sorteado já ativo**, o próximo sorteado já foi gerado no início dele (ou seguirá o `minGap` a partir do encerramento), preservando o ritmo de ~2 eventos/mês.
   - Cancelar um **manual** (ativo ou futuro) não afeta a âncora de `minGap` do sorteio automático.

5. **Bloqueio de colisão**
   - Criação manual (agora ou futura) e alteração de data são recusadas com **`409 Conflict`** (`ErrConflict`) quando a janela `[starts_at, ends_at)`:
     - encosta em algum dia de **feriado nacional** no fuso `America/Sao_Paulo` (`touchesHoliday`); ou
     - sobrepõe **outro evento não cancelado** (`a.StartsAt.Before(b.EndsAt) && b.StartsAt.Before(a.EndsAt)`), ignorando o próprio `id` na edição.
   - O sorteio automático (`DrawAvoiding`) também passa a evitar sobreposição com eventos manuais futuros agendados (além de feriados).
   - `Service.current` mantém a prioridade defensiva `manual > feriado > sorteado` caso alguma sobreposição chegue ao banco fora do fluxo da API.

6. **Banner "Próximo evento" dos usuários comuns**
   - `Service.next(now)` deixa de filtrar `!e.Manual` para eventos futuros (`e.StartsAt.After(now)`), passando a exibir no banner o evento que começar primeiro entre **manual agendado**, **sorteado** e **feriado nacional**.
   - `eventKey` passa a incluir `EndsAt.Unix()` (`<kind>@<starts_unix>@<ends_unix>`), garantindo o broadcast WebSocket `xp:event` mesmo quando o time altera apenas a duração do próximo evento.

7. **Rotas legadas mantidas**
   - `GET /api/xp-events/active`, `POST /api/xp-events` e `DELETE /api/xp-events/active` continuam existindo como plano B via API, reutilizando as mesmas regras de colisão e auditoria (com `actorID` de quem chamou).

8. **Visibilidade e Auditoria**
   - A aba exibe quatro blocos: **Ativo agora**, **Próximo feriado** (3x), **Próximos agendados** (sorteado e manuais futuros, em ordem cronológica) e **Histórico recente** (últimos 30 eventos encerrados ou cancelados, do mais novo para o mais antigo).
   - Todas as ações gravam em `admin_audit_log` ([ADR 0097](../../adr/0097-painel-do-time-em-admin.md)) com `target_type = "evento_xp"`, `target_id = strconv.FormatInt(id, 10)` e as ações:
     - `xp_event.agendar` (detalhe: `kind`, `starts_at`, `ends_at`, `imediato`)
     - `xp_event.alterar` (detalhe: `antes` e `depois` com `kind`, `starts_at`, `ends_at`)
     - `xp_event.cancelar` (detalhe: `kind`, `starts_at`, `ends_at`, `manual`, `ativo`)
   - Como `target_id` é numérico (não UUID), o `AuditRepository` devolve `target_label` vazio e a aba Auditoria mostra o tipo e o ID como texto simples, sem link quebrado.
   - Falha ao gravar auditoria é apenas logada (a operação de banco já ocorreu), seguindo o padrão de `internal/comunicado/audit.go`.

## Arquitetura

- **Sem ADR novo e sem migration:** reutiliza integralmente os ADRs 0090, 0097 e 0098. A tabela `xp_events` (`backend/migrations/000241_xp_events.up.sql`) já contém todas as colunas necessárias (`id`, `kind`, `percent`, `starts_at`, `ends_at`, `manual`, `cancelled_at`, `created_at`), e `admin_audit_log` já existe (`000251_admin_audit_log.up.sql`). Nenhuma dependência nova. Será adicionado apenas um **Adendo** curto em `docs/adr/0090-eventos-de-xp-sorteados.md`.

### Backend (`backend/internal/xpevent/` e `backend/cmd/wire_xp_events.go`)

Responsabilidades novas ficam em arquivos dedicados para manter `service.go` e `handler.go` enxutos e com CRAP ≤ 15:

| Arquivo | Papel |
|---|---|
| `backend/internal/xpevent/model.go` | Mantém `Event` público (`Manual json:"-"`); adiciona `AdminEvent` (com `manual`, `cancelled_at`, `created_at`, `status` derivado), `AdminOverview`, `ScheduleInput`, `RescheduleInput`, `maxDuration(kind, manual)` e `overlaps(a, b)` |
| `backend/internal/xpevent/draw.go` | Adiciona `DrawAvoiding(r, earliest, loc, existing)` evitando feriados e sobreposição com `existing`; `Draw` delega para `DrawAvoiding(..., nil)` |
| `backend/internal/xpevent/next.go` | Inclui eventos manuais futuros (`e.StartsAt.After(now)`) na busca do próximo |
| `backend/internal/xpevent/repository.go` | Adiciona `FindByID`, `Update`, `History`, `LatestNonCancelledDrawn` e `LatestStartedDrawn` |
| `backend/internal/xpevent/service.go` | Ajusta `Refresh` (diferenciar sorteado futuro vivo vs. âncora de `minGap`, passando `pending` ao `DrawAvoiding`) e `eventKey` (incluir `EndsAt.Unix()`) |
| `backend/internal/xpevent/audit.go` (novo) | Interface `auditor`, `WithAudit` e helpers `recordScheduled`, `recordUpdated`, `recordCancelled` |
| `backend/internal/xpevent/manage.go` (novo) | Sentinelas `ErrConflict`, `ErrNotFound`, `ErrNotEditable`; `AdminOverview`, `Schedule`, `Reschedule`, `CancelByID` e validações de colisão sob `tickMu` |
| `backend/internal/xpevent/admin_handler.go` (novo) | `AdminHandler` (`Overview`, `Create`, `Update`, `Cancel`) e tradução de erros HTTP |
| `backend/internal/xpevent/handler.go` | `Start` e `Cancel` passam a delegar para `Schedule` / `CancelActive` levando `userID` para auditoria |
| `backend/internal/xpevent/routes.go` | Adiciona `AdminRoutes(router, h, authMiddleware, requireTeam)` em `/admin/xp-events` |
| `backend/cmd/wire_xp_events.go` | Liga `.WithAudit(admin.NewAuditLog(a.db))` e registra `AdminRoutes` com `admin.RequireTeam` |

**Contrato REST (`/api/admin/xp-events`)** — já coberto pela regex `neverOpen` (`admin/` e `xp-events`) em `backend/cmd/api_routes_db_test.go`:

- `GET /api/admin/xp-events` → `200 OK`: `{ active, upcoming, next_holiday, history }`
- `POST /api/admin/xp-events` → corpo `{ kind, starts_at?, minutes }` → `201 Created` (`AdminEvent`)
- `PATCH /api/admin/xp-events/:id` → corpo `{ kind, starts_at, minutes }` → `200 OK` (`AdminEvent`)
- `DELETE /api/admin/xp-events/:id` → `204 No Content`

Mapeamento de erros HTTP: `ErrInvalid` → `400`, `ErrNotFound` / `ErrNoActive` → `404`, `ErrConflict` / `ErrHoliday` / `ErrNotEditable` → `409`.

**Concorrência:** `Schedule`, `Reschedule` e `CancelByID` adquirem `tickMu` ao redor de validação de colisão + escrita + atualização do estado/re-sorteio, impedindo corrida entre o ticker de 30 s e ações simultâneas do time.

### Frontend (`frontend/src/renderer/src/features/xpEvents/` e `features/admin/`)

Segue o padrão de `AvisosTab` e `ApmTab`: a implementação mora na feature dona (`features/xpEvents/`), e `features/admin/` apenas registra a aba, atualiza a Visão geral e adiciona os rótulos da Auditoria.

| Arquivo | Papel |
|---|---|
| `features/xpEvents/api/xpEventsAdmin.ts` (novo) | Chamadas REST para `/admin/xp-events` |
| `features/xpEvents/lib/xpEventsAdmin.ts` (novo) + `.test.ts` | Tipos, parsing seguro de `AdminOverview`, conversão `datetime-local` ↔ ISO (reaproveitando helpers de `features/events/lib/eventTime.ts`), validação de formulário, limites de duração por tipo/origem e formatação de janela/duração |
| `features/xpEvents/hooks/useXpEventsAdmin.ts` (novo) | Carregamento, erro/retry, criação, edição, cancelamento e recarga automática quando o `useXpEventStore` recebe mudança via WebSocket |
| `features/xpEvents/components/admin/XpEventsAdminTab.tsx` (novo) | Orquestra cabeçalho, estados de carregamento/erro, seções e modais |
| `features/xpEvents/components/admin/ActiveEventCard.tsx` (novo) | Cartão do evento ativo (ou estado vazio) com ação `Encerrar agora` |
| `features/xpEvents/components/admin/UpcomingEventsList.tsx` (novo) | Lista de eventos futuros (sorteado e manuais) com selo de origem, `Alterar data` e `Cancelar` |
| `features/xpEvents/components/admin/XpEventFormModal.tsx` (novo) | Modal único para criar (imediato ou agendado) e alterar data/tipo/duração |
| `features/xpEvents/components/admin/XpEventCancelModal.tsx` (novo) | Modal de confirmação com texto específico para ativo, manual futuro ou sorteado futuro |
| `features/xpEvents/components/admin/XpEventHistory.tsx` (novo) | Histórico recente: cartões abaixo de `lg`, tabela a partir de `lg` (padrão `AuditList.tsx`) |
| `features/admin/lib/adminTabs.tsx` | Registra `{ id: 'eventos-xp', label: 'Eventos de XP', Component: XpEventsAdminTab }` após `Desempenho` |
| `features/admin/lib/teamTools.ts` | Remove `Eventos de XP` de `API_ONLY_TOOLS` |
| `features/admin/components/overview/TeamTools.tsx` | Só exibe "Só pela API, ainda sem tela" quando `API_ONLY_TOOLS.length > 0` |
| `features/admin/lib/auditLabels.ts` | Adiciona rótulos de `xp_event.agendar`, `xp_event.alterar`, `xp_event.cancelar` e `evento_xp` |

**Design system:** apenas ícones SVG de `shared/ui/icons` (reaproveitando `XP_EVENT_ICONS`), `Button`, `Modal`, `Input`, `SectionHeader`, tokens de cor semânticos, escala `text-ds-*`, raios da escala e `focus-ring`. Sem emojis, símbolos Unicode decorativos ou cores cruas.

## Comportamento responsivo (360 / 768 / 1280 px)

- **360 px (mobile-first):** coluna única; cabeçalho empilha título e botões com `flex-wrap`; cartões empilhados; ações sempre visíveis com alvo ≥ 40×40 px (sem depender de hover); modais ocupam a tela conforme padrão de `Modal`; histórico renderizado em cartões (`lg:hidden`).
- **768 px (`md:`):** cabeçalho com ações (`Atualizar` e `Novo evento`) alinhadas à direita; grade de 2 colunas (`grid-cols-1 md:grid-cols-2`) para **Ativo agora** e **Próximo feriado**; campos de data/hora e duração lado a lado no modal.
- **1280 px (`xl:`):** contêiner `max-w-6xl` herdado do `AdminPanel`; histórico renderizado em tabela com `overflow-x-auto` (`hidden lg:block`).

## Textos de UI (para aprovação humana)

- **Aba:** `Eventos de XP` (URL `/admin/eventos-xp`)
- **Cabeçalho e ações:** `Novo evento`, `Atualizar`
- **Seções (`SectionHeader`):** `Ativo agora`, `Próximo feriado`, `Próximos agendados`, `Histórico recente`
- **Estados vazios:**
  - `Nenhum evento de XP ativo agora.`
  - `Nenhum evento futuro agendado.`
  - `Nenhum evento no histórico.`
- **Selos de origem:** `Manual`, `Sorteado`, `Feriado (3x)`
- **Situação no histórico:** `Encerrado`, `Cancelado`
- **Ações de cartão:** `Encerrar agora`, `Alterar data`, `Cancelar`
- **Modal de criação/edição:**
  - Títulos: `Novo evento de XP` / `Alterar evento de XP`
  - Modo (apenas na criação): `Começar agora` / `Agendar data`
  - Campos: `Tipo`, `Início (horário local)`, `Duração`
  - Nota informativa: `Feriados e sobreposições com outros eventos são bloqueados automaticamente. Multiplicador fixo em 2x.`
  - Botões: `Cancelar`, `Disparar agora`, `Agendar evento`, `Salvar alteração`
- **Modal de cancelamento:**
  - Títulos: `Encerrar evento agora?` / `Cancelar evento agendado?`
  - Corpo (evento ativo): `O multiplicador volta ao normal na hora para quem está em chamada.`
  - Corpo (manual futuro): `O evento sai da agenda e do banner de próximo evento.`
  - Corpo (sorteado futuro): `Este evento será cancelado e o sistema sorteará automaticamente outro no lugar.`
  - Botões de confirmação: `Encerrar agora` / `Cancelar evento`
- **Toasts e erros:**
  - `Evento disparado.`
  - `Evento agendado.`
  - `Evento atualizado.`
  - `Evento cancelado.`
  - `A data escolhida coincide com um feriado ou outro evento.`
  - `Não foi possível salvar o evento.`
  - `Não foi possível carregar os eventos de XP.`
- **Rótulos na Auditoria (`auditLabels.ts`):**
  - `xp_event.agendar`: `agendou um evento de XP`
  - `xp_event.alterar`: `alterou um evento de XP`
  - `xp_event.cancelar`: `cancelou um evento de XP`
  - `evento_xp`: `Evento de XP`

## Fora de escopo

- Tela de administração no app Android (`mobile/` não possui `/admin`).
- Editar ou cancelar feriados nacionais; editar evento já em andamento.
- Multiplicadores customizados fora de 2x (eventos comuns/manuais) e 3x (feriados).
- Alterar `minGap` (10 dias) ou `spreadHours` (10 dias) pela interface.
- Remover as rotas legadas `POST /api/xp-events` e `DELETE /api/xp-events/active`.

## Verificação de ponta a ponta

1. **Testes automatizados e catracas:**
   - `go test ./internal/xpevent/...` e `go test ./cmd -run TestDBTabelaDaAPI`
   - `npx vitest run src/renderer/src/features/xpEvents src/renderer/src/features/admin` (em `frontend/`)
   - `node scripts/affected-tests.mjs pr` (testes afetados, `go vet`, `typecheck`, `check-structure.mjs`, `check-design.mjs` e `crap.mjs` com CRAP ≤ 15 em toda função tocada)
2. **Revisão de UI e responsividade:**
   - Rodar a skill `web-design-guidelines` nos `.tsx` criados e alterados.
   - Abrir `/admin/eventos-xp` no `yarn dev:web` e conferir **360 px**, **768 px** e **1280 px** (sem overflow horizontal, alvos de toque adequados, foco visível por teclado e contraste pelos tokens do tema).
3. **Fluxo funcional manual:**
   - Disparar evento agora → aparece em **Ativo agora**, no banner dos usuários e na Auditoria (`xp_event.agendar`).
   - Agendar evento futuro → aparece em **Próximos agendados** e (se for o mais próximo) no banner de próximo evento dos usuários.
   - Tentar agendar ou mover para um feriado ou cima de outro evento → recebe `409` e exibe a mensagem clara de conflito.
   - Alterar data, tipo ou duração do próximo sorteado (incluindo `weekend` até 48 h) → atualiza na agenda, no banner via WebSocket e grava `antes`/`depois` na Auditoria (`xp_event.alterar`).
   - Cancelar o sorteado futuro → aparece no **Histórico recente** como `Cancelado`, grava na Auditoria (`xp_event.cancelar`) e um novo sorteado surge automaticamente na agenda.
   - Conferir que a Visão geral do `/admin` não exibe mais `Eventos de XP` nem o subtítulo `"Só pela API, ainda sem tela"` quando a lista está vazia.
