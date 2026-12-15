# Denúncia de mensagem e perfil de usuário (#792): plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** permitir que qualquer conta verificada denuncie mensagens (escolhendo entre os administradores do servidor ou os administradores da Salinha) e perfis (avatar/banner explícito ou gore, links suspeitos, informações inapropriadas), com fila de análise dedicada para administradores de servidor e para a equipe da Salinha (desktop/web e Android).

**Architecture:** domínio novo `backend/internal/report` (ADR 0102) com snapshot imutável da evidência em JSONB, roteamento dual (`server` | `salinha`) e interfaces pequenas para leitura de mensagem, canal, conversa, usuário, perfil de servidor, permissões, auditoria e publicação no Hub WebSocket. Desktop/web em `frontend/src/renderer/src/features/reports/`, Android em `mobile/src/features/reports/` (cópia adaptada da lógica pura e da fila do servidor).

**Tech Stack:** Go 1.26 (Gin, pgx), PostgreSQL, React + Zustand + Tailwind v4 (Vitest + Testing Library), Expo/React Native (Jest).

**Spec:** `docs/superpowers/specs/2026-12-14-denuncia-mensagem-perfil-design.md`

**ADR:** `docs/adr/0102-denuncias-com-snapshot-de-evidencia.md`

## Global Constraints

- **Branches:** PR 1 em `feat/denuncia-mensagem-perfil` (criada a partir de `upstream/develop`). PR 2 em `feat/denuncia-mensagem-perfil-app` (criada em cima da branch do PR 1).
- **Migration:** `000258_reports.{up,down}.sql` (sempre conferir duplicados com `node scripts/check-migrations.mjs`).
- **Segurança e limites:**
  - `requireVerified` no `POST /api/reports`.
  - Rate limit: `10` denúncias por hora por pessoa (`ratelimit.ByUser`).
  - Permissão de fila do servidor (`destination = 'server'`): `permission.Administrator` / `Perm.ADMINISTRATOR` (dono e Administrador veem todos os canais, evitando vazamento de canais privados).
  - Permissão de fila da Salinha (`destination = 'salinha'`): `TECH_TEAM_USER_IDS` (mesmo padrão de `aviso`, `proposal` e `gamesuggestion`).
- **Qualidade e anti-god-file:**
  - CRAP ≤ 15 em toda função tocada (medir baseline antes de editar com `node scripts/crap.mjs --files ...`).
  - `UserProfileCard.tsx` (378 linhas), `UserContextMenu.tsx` (355 linhas) e `UserContextMenuSections.tsx` (388 linhas) estão próximos do limite de 400 linhas: **não engordá-los**. Delegar a UI para componentes próprios em `features/reports/components/` (`ReportProfileButton`, `ReportUserMenuItem`) e manter `UserContextMenuSections.tsx` intocado.
  - Nunca adicionar campos a `chatStore`, `serverStore` ou `callStore`.
  - Sem dependência nova (`go.mod`, `package.json`).
  - Sem atribuição a IA em commits ou PRs.
- **Design e responsivo:**
  - `FlagIcon` em `shared/ui/icons/actions.tsx`; botões com `Button`/`IconButton`; diálogos com `Modal`; tokens `text-ds-*` e cores do `@theme`; foco com `focus-ring`.
  - Funcionar de 360 px a telas largas, com toque e teclado, sem depender de hover.
  - Segurança de evidências: imagens em categorias sensíveis (`explicit_avatar`, `explicit_content`) iniciam borradas/ocultas atrás de botão explícito; links capturados são exibidos apenas como texto plano copiável (nunca `<a>` clicável).
- **Textos da UI (precisam de aprovação humana antes da implementação/commit):**
  - Entradas nos menus: `Denunciar mensagem` · `Denunciar perfil`
  - Modal / folha de denúncia:
    - Títulos: `Denunciar mensagem` · `Denunciar perfil`
    - Destino: rótulo `Para quem enviar?` · opções `Administradores do servidor` (`Envia para os administradores deste servidor analisarem.`) e `Administração da Salinha` (`Envia diretamente para a equipe da Salinha.`) · nota fixa quando só Salinha: `Esta denúncia será enviada para a administração da Salinha.`
    - Categorias de mensagem (`Qual é o motivo?`): `Assédio ou ofensas` (`harassment`), `Discurso de ódio` (`hate_speech`), `Conteúdo explícito ou gore` (`explicit_content`), `Spam, golpe ou link suspeito` (`spam_scam`), `Conteúdo ilegal ou ameaça` (`illegal_danger`), `Outro motivo` (`other`)
    - Categorias de perfil (`Qual é o motivo?`): `Avatar ou banner explícito / gore` (`explicit_avatar`), `Links suspeitos ou golpe` (`suspicious_links`), `Nome, bio ou informações inapropriadas` (`inappropriate_info`), `Falsa identidade` (`impersonation`), `Outro motivo` (`other`)
    - Campo livre: rótulo `Detalhes adicionais` · placeholder opcional `Explique o que aconteceu (opcional)` · placeholder obrigatório (`other`) `Explique o motivo da denúncia`
    - Botões: `Cancelar` · `Enviar denúncia`
  - Feedback ao denunciar:
    - Sucesso: `Denúncia enviada. Obrigado por ajudar a manter a Salinha segura.`
    - Duplicada (`already_reported`): `Você já enviou uma denúncia para isso e ela está em análise.`
    - Rate limit (`429`): `Muitas denúncias em pouco tempo. Tente novamente mais tarde.`
    - Genérico: `Não foi possível enviar a denúncia.`
  - Filas de moderação:
    - Seção do servidor: `Denúncias` (subtítulo `Denúncias de mensagens e perfis enviadas aos administradores deste servidor.`)
    - Card em Melhorias (time tech): `Denúncias` (`Analise denúncias de mensagens e perfis enviadas para a equipe. Só o time vê este card.`)
    - Filtros: `Em aberto` · `Resolvidas` · `Arquivadas` · `Todas` · `Mensagens` · `Perfis`
    - Vazios: `Nenhuma denúncia em aberto.` · `Nenhuma denúncia encontrada.`
    - Spoiler e links: `Conteúdo sensível ocultado` · `Mostrar imagem` · `Ocultar imagem` · `Copiar link` (`Link copiado.`)
    - Ações da moderação: `Resolver` · `Arquivar` · `Ir para mensagem` · `Excluir mensagem` · `Nota da resolução (opcional)` · toasts `Denúncia marcada como resolvida.` · `Denúncia arquivada.` · erro `Não foi possível atualizar a denúncia.`
  - Auditoria:
    - `report.resolve` → label `Denúncia resolvida`, frase `{a} resolveu uma denúncia contra {t}` (ou `{a} resolveu uma denúncia`)
    - `report.dismiss` → label `Denúncia arquivada`, frase `{a} arquivou uma denúncia contra {t}` (ou `{a} arquivou uma denúncia`)

## Review Focus

- **Canal privado:** denúncia de mensagem em canal onde o denunciante não tem `ViewChannel` → `403`, sem vazar dados do canal ou da mensagem (Task 3/4).
- **Destino inválido em DM:** denúncia de mensagem de DM/grupo com `destination: "server"` → `400 invalid_destination` (Task 3/4).
- **Alvos bloqueados:** auto-denúncia, bot (`bot.IsBot`) e mensagem de sistema (`system_kind != nil`) → `400` (Task 3).
- **Imutabilidade do snapshot:** após denunciar, apagar/editar a mensagem ou trocar avatar/links do denunciado não altera o `evidence_snapshot` exibido na fila; excluir o servidor ou canal não quebra a tabela (`ON DELETE SET NULL`) (Task 1/3).
- **Concorrência na resolução:** dois administradores resolvem a mesma denúncia ao mesmo tempo → apenas o primeiro vence; o segundo recebe `409 already_resolved` (Task 1/3/4).
- **Deduplicação por destino:** segunda denúncia `open` do mesmo autor para o mesmo alvo e destino → `409 already_reported`; mesma mensagem denunciada para `server` e depois para `salinha` → `201` (Task 1/3).
- **Perfil de desconhecido:** abrir cartão de perfil pelo rank global (sem vínculo de amizade/DM) mostra o botão `Denunciar perfil` no desktop e no Android (Task 7/13).
- **Autorização do time Salinha:** usuário fora de `TECH_TEAM_USER_IDS` recebe `403` em `/api/salinha/reports*` e `{ can_manage: false, open_count: 0 }` em `/api/salinha/reports/summary` (Task 4/9).
- **Segurança da evidência:** imagens de `explicit_avatar` e `explicit_content` ficam borradas até o clique em `Mostrar imagem`; links da evidência nunca são renderizados como `<a href>` clicável (Task 8/14).

---

## PR 1: Backend + Desktop/Web

### Task 1: Baseline de CRAP + Migration `000258_reports` + modelo, validação e repositório

**Files:**
- Create: `backend/migrations/000258_reports.up.sql`, `backend/migrations/000258_reports.down.sql`
- Create: `backend/internal/report/model.go`, `backend/internal/report/validation.go`, `backend/internal/report/validation_test.go`, `backend/internal/report/repository.go`, `backend/internal/report/repository_db_test.go`

**Interfaces:**
- Tabela `reports`:
  - `id UUID PRIMARY KEY DEFAULT gen_random_uuid()`
  - `target_type TEXT NOT NULL CHECK (target_type IN ('message', 'profile'))`
  - `destination TEXT NOT NULL CHECK (destination IN ('server', 'salinha'))`
  - `status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed'))`
  - `category TEXT NOT NULL`
  - `details TEXT NOT NULL DEFAULT '' CHECK (char_length(details) <= 500)`
  - `reporter_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE`
  - `reported_user_id UUID REFERENCES users(id) ON DELETE SET NULL`
  - `server_id UUID REFERENCES servers(id) ON DELETE SET NULL`
  - `channel_id UUID REFERENCES channels(id) ON DELETE SET NULL`
  - `conversation_id UUID REFERENCES conversations(id) ON DELETE SET NULL`
  - `message_id UUID REFERENCES messages(id) ON DELETE SET NULL`
  - `evidence_snapshot JSONB NOT NULL`
  - `resolution_note TEXT NOT NULL DEFAULT '' CHECK (char_length(resolution_note) <= 500)`
  - `resolved_by UUID REFERENCES users(id) ON DELETE SET NULL`
  - `resolved_at TIMESTAMPTZ`
  - `created_at TIMESTAMPTZ NOT NULL DEFAULT now()`
- Índices:
  - Único parcial para mensagem aberta: `CREATE UNIQUE INDEX reports_one_open_message ON reports (reporter_id, message_id, destination) WHERE status = 'open' AND target_type = 'message' AND message_id IS NOT NULL;`
  - Único parcial para perfil aberto: `CREATE UNIQUE INDEX reports_one_open_profile ON reports (reporter_id, reported_user_id, destination, COALESCE(server_id, '00000000-0000-0000-0000-000000000000'::uuid)) WHERE status = 'open' AND target_type = 'profile' AND reported_user_id IS NOT NULL;`
  - Consulta fila do servidor: `(server_id, status, created_at DESC) WHERE destination = 'server'`
  - Consulta fila da Salinha: `(status, created_at DESC) WHERE destination = 'salinha'`
- `model.go`: tipos `TargetType` (`message`, `profile`), `Destination` (`server`, `salinha`), `Status` (`open`, `resolved`, `dismissed`), `Report`, `CreateInput`, `ResolveInput`, `ListFilter`, `Snapshot` (com `MessageSnapshot` e `ProfileSnapshot`), e sentinelas `ErrNotFound`, `ErrForbidden`, `ErrInvalidInput`, `ErrInvalidDestination`, `ErrAlreadyReported`, `ErrAlreadyResolved`, `ErrCannotReportSelf`, `ErrCannotReportTarget`.
- `Repository`: `Create(ctx, Report) (*Report, error)` (traduz `23505` para `ErrAlreadyReported`), `FindByID(ctx, id) (*Report, error)`, `ListByServer(ctx, serverID string, filter ListFilter) ([]Report, error)`, `ListSalinha(ctx, filter ListFilter) ([]Report, error)`, `CountOpenByServer(ctx, serverID string) (int, error)`, `CountOpenSalinha(ctx) (int, error)`, `Resolve(ctx, id, status, actorID, note string) (*Report, error)` (`UPDATE ... WHERE id = $1 AND status = 'open' RETURNING ...`, retorna `ErrAlreadyResolved` quando existe mas não está `open` e `ErrNotFound` quando não existe).

- [ ] Step 1: Meça e registre o baseline de CRAP dos arquivos existentes que serão tocados no PR 1:
  `node scripts/crap.mjs --files backend/cmd/wire.go backend/internal/audit/model.go frontend/src/renderer/src/features/chat/lib/messageMenu.ts frontend/src/renderer/src/features/chat/lib/messageItem.ts frontend/src/renderer/src/features/chat/components/MessageActionsBar.tsx frontend/src/renderer/src/features/chat/components/MessageItem.tsx frontend/src/renderer/src/features/profile/components/UserProfileCard.tsx frontend/src/renderer/src/features/profile/components/UserContextMenu.tsx frontend/src/renderer/src/features/servers/lib/serverSettingsNav.ts frontend/src/renderer/src/features/servers/components/ServerSettingsScreen.tsx frontend/src/renderer/src/features/improvements/pages/ImprovementsHub.tsx`
- [ ] Step 2: Escreva `validation_test.go` (categorias válidas por `target_type`, `other` exige `details`, teto de 500 chars) e `repository_db_test.go` (Create duplicado → `ErrAlreadyReported`; mesmo alvo em destinos distintos → OK; Resolve atômico duas vezes → segundo retorna `ErrAlreadyResolved`; contagens de abertas; `ON DELETE SET NULL` ao apagar mensagem/canal/servidor).
- [ ] Step 3: Rode `go test ./internal/report` → FAIL (pacote ainda não existe).
- [ ] Step 4: Crie a migration `000258_reports.{up,down}.sql`, `model.go`, `validation.go` e `repository.go`.
- [ ] Step 5: Rode `node scripts/check-migrations.mjs` e `go test ./internal/report` → PASS (incluindo DB tests se `TEST_DATABASE_URL` estiver configurada).
- [ ] Step 6: Commit `feat(denuncias): tabela e repositorio de denuncias`.

---

### Task 2: Ações de auditoria `report.resolve` e `report.dismiss`

**Files:**
- Modify: `backend/internal/audit/model.go`, `backend/internal/audit/changes_test.go`
- Modify: `frontend/src/renderer/src/features/auditlog/api/auditLog.ts`, `frontend/src/renderer/src/features/auditlog/lib/auditActions.ts`, `frontend/src/renderer/src/features/auditlog/lib/auditActions.test.ts`, `frontend/src/renderer/src/features/auditlog/components/AuditActionIcon.tsx`

**Interfaces:**
- Em `backend/internal/audit/model.go`: `ReportResolve Action = "report.resolve"`, `ReportDismiss Action = "report.dismiss"`, `TargetReport = "report"` adicionados a `Actions`.
- No frontend (`auditlog/`): catálogo `AuditAction`, textos e ícone (`FlagIcon` / tom `create` para `report.resolve`, `update` ou `delete` para `report.dismiss`) em `auditActions.ts` e `AuditActionIcon.tsx`.

- [ ] Step 1: Adicione casos em `changes_test.go` e `auditActions.test.ts` cobrindo `report.resolve` e `report.dismiss`.
- [ ] Step 2: Rode os testes → FAIL.
- [ ] Step 3: Atualize `audit/model.go` e os arquivos de `features/auditlog/`.
- [ ] Step 4: Rode `go test ./internal/audit` e `node scripts/affected-tests.mjs loop` → PASS.
- [ ] Step 5: Commit `feat(auditoria): acoes de resolucao e arquivamento de denuncias`.

---

### Task 3: Snapshot de evidências e serviço `report.Service`

**Files:**
- Create: `backend/internal/report/snapshot.go`, `backend/internal/report/service.go`, `backend/internal/report/service_test.go`

**Interfaces:**
- Interfaces pequenas declaradas em `service.go` (consumidor):
  - `store`: métodos do `Repository` da Task 1.
  - `MessageLookup`: `FindByID(ctx, id string) (*MessageData, error)` (adaptado no `wire_reports.go` a partir de `message.Repository`).
  - `ChannelLookup`: `FindServerID(ctx, channelID string) (string, error)`.
  - `ConversationLookup`: `IsMember(ctx, conversationID, userID string) (bool, error)`.
  - `UserLookup`: `FindActivePublic(ctx, userID string) (*UserData, error)`.
  - `MemberProfileLookup`: `FindMemberSnapshot(ctx, serverID, userID string) (*MemberSnapshotData, error)` (status de membro + apelido + overrides de `memberprofile`).
  - `PermissionChecker`: `CanInChannel(ctx, serverID, channelID, userID string, want int64) (bool, error)` e `HasServerPerm(ctx, serverID, userID string, want int64) (bool, error)`.
  - `AuditRecorder`: `Record(ctx, audit.Event)` (assíncrono/best-effort como nos outros domínios).
  - `Publisher`: `PublishServerReportsChanged(serverID string)` e `PublishSalinhaReportsChanged(userIDs []string)`.
- Métodos públicos de `Service`:
  - `NewService(store, msgs, chans, convs, users, memberProfiles, perms, audit, pub, techIDs []string) *Service`
  - `Create(ctx, reporterID string, in CreateInput) (*Report, error)`
  - `ListServer(ctx, actorID, serverID string, filter ListFilter) ([]Report, error)`
  - `OpenCountServer(ctx, actorID, serverID string) (int, error)`
  - `ListSalinha(ctx, actorID string, filter ListFilter) ([]Report, error)`
  - `SalinhaSummary(ctx, actorID string) (SalinhaSummary, error)` (`{ CanManage bool, OpenCount int }`)
  - `ResolveServer(ctx, actorID, serverID, reportID string, in ResolveInput) (*Report, error)`
  - `ResolveSalinha(ctx, actorID, reportID string, in ResolveInput) (*Report, error)`
- Regras no `Service`:
  - `Create` de mensagem: busca mensagem → verifica `system_kind == nil` e `!bot.IsBot(authorID)` → verifica `authorID != reporterID` → se `channel_id != nil`, busca `serverID`, exige `ViewChannel`; se `conversation_id != nil`, exige `IsMember` e rejeita `destination == "server"` (`ErrInvalidDestination`) → monta `MessageSnapshot` (conteúdo, anexos, gif, figurinha, enquete, `forwarded_from`, nome/username/avatar do autor) → grava → publica evento.
  - `Create` de perfil: valida `targetID != reporterID` e `!bot.IsBot(targetID)` → busca usuário ativo → se `destination == "server"`, exige `server_id` válido e que ambos sejam membros do servidor; se `destination == "salinha"` com `server_id` opcional e ambos membros, captura também `MemberSnapshotData` → monta `ProfileSnapshot` (username, display_name, avatar_url, banner_url, banner_color, bio, pronouns, status_text, links, mais `server_profile` se aplicável) → grava → publica evento.
  - `ResolveServer`: verifica `HasServerPerm(..., permission.Administrator)` → busca `report` e garante `destination == 'server' && server_id == serverID` → chama `store.Resolve` → grava auditoria (`report.resolve` / `report.dismiss`) → publica `PublishServerReportsChanged`.
  - `ListSalinha` / `ResolveSalinha`: exige `tech[actorID]` (`ErrForbidden`), senão resolve e publica `PublishSalinhaReportsChanged`.

- [ ] Step 1: Escreva `service_test.go` com fakes para todas as interfaces pequenas, cobrindo todos os cenários do Review Focus (canal privado sem acesso, DM com `destination=server`, auto-denúncia, bot, mensagem de sistema, snapshot imutável com avatar/links e overrides de servidor, resolução concorrente, auditoria gravada, `TECH_TEAM_USER_IDS`).
- [ ] Step 2: Rode `go test ./internal/report` → FAIL.
- [ ] Step 3: Implemente `snapshot.go` e `service.go` mantendo funções curtas (CRAP ≤ 15).
- [ ] Step 4: Rode `go test ./internal/report` e `node scripts/crap.mjs --files backend/internal/report/service.go backend/internal/report/snapshot.go` → PASS e CRAP ≤ 15.
- [ ] Step 5: Commit `feat(denuncias): regras de negocio e snapshot de evidencia`.

---

### Task 4: Handler, rotas HTTP, eventos WebSocket e wiring

**Files:**
- Create: `backend/internal/report/handler.go`, `backend/internal/report/handler_test.go`, `backend/internal/report/routes.go`
- Create: `backend/internal/platform/websocket/report_events.go`, `backend/internal/platform/websocket/report_events_test.go`
- Create: `backend/cmd/wire_reports.go`
- Modify: `backend/cmd/wire.go`

**Interfaces:**
- Rotas em `routes.go` (todas sob `authMiddleware`):
  - `POST /reports` (`requireVerified`, `ratelimit.ByUser(ratelimit.New(10, time.Hour, 10000), "muitas denúncias, espere um pouco")`) → `201` `Report`
  - `GET /servers/:id/reports` (params `status`, `target_type`, `limit`) → `200` `[]Report`
  - `GET /servers/:id/reports/count` → `200` `{ "open_count": int }`
  - `POST /servers/:id/reports/:reportId/resolve` (`{ "action": "resolved" | "dismissed", "note": string }`) → `200` `Report`
  - `GET /salinha/reports` (params `status`, `target_type`, `limit`) → `200` `[]Report`
  - `GET /salinha/reports/summary` → `200` `{ "can_manage": bool, "open_count": int }`
  - `POST /salinha/reports/:reportId/resolve` → `200` `Report`
- Mapeamento de erros HTTP com `code`:
  - `ErrNotFound` → 404 `not_found`
  - `ErrForbidden` → 403 `forbidden`
  - `ErrInvalidInput` → 400 `invalid_input`
  - `ErrInvalidDestination` → 400 `invalid_destination`
  - `ErrCannotReportSelf` → 400 `cannot_report_self`
  - `ErrCannotReportTarget` → 400 `cannot_report_target`
  - `ErrAlreadyReported` → 409 `already_reported`
  - `ErrAlreadyResolved` → 409 `already_resolved`
  - Erros de UUID inválido → 400 `invalid_id`
- Hub WebSocket (`report_events.go`):
  - `PublishServerReportsChanged(serverID)` → `server:reports` `{ "server_id": serverID }` na sala `server:<id>`, filtrado por `permission.Has(snap.Server(userID), permission.Administrator)`.
  - `PublishSalinhaReportsChanged(userIDs)` → `salinha:reports` `{}` via `SendToUser` para cada ID em `userIDs`.
- `cmd/wire_reports.go`: adaptadores finos para `message.Repository`, `channel.Repository`, `conversation.Repository`, `user.Repository`, `memberprofile.Repository`, `server.Repository` e `permission.Service`; ligado em `cmd/wire.go` (`a.wireReports()`).

- [ ] Step 1: Escreva `handler_test.go` (mapeamento de todos os erros, UUID inválido, 403 sem permissão, `summary` para não-tech vs tech) e `report_events_test.go` (filtro de `Administrator` no Hub e envio por usuário).
- [ ] Step 2: Rode os testes → FAIL.
- [ ] Step 3: Implemente `handler.go`, `routes.go`, `report_events.go`, `wire_reports.go` e ligue em `wire.go`.
- [ ] Step 4: Rode `go build ./... && go vet ./... && go test ./internal/report ./internal/platform/websocket ./cmd` → PASS.
- [ ] Step 5: Commit `feat(denuncias): rotas HTTP, eventos WebSocket e wiring`.

---

### Task 5: Desktop/Web — ícone, tipos WS, cliente API, metadados, stores e sync em tempo real

**Files:**
- Modify: `frontend/src/renderer/src/shared/ui/icons/actions.tsx`, `frontend/src/renderer/src/shared/ui/icons/index.ts` (exportar `FlagIcon`)
- Modify: `frontend/src/renderer/src/shared/api/ws.ts` (`'server:reports' | 'salinha:reports'`)
- Modify: `frontend/src/renderer/src/main.tsx` (registrar `startReportsEvents()`)
- Create: `frontend/src/renderer/src/features/reports/api/reports.ts`
- Create: `frontend/src/renderer/src/features/reports/lib/reportMeta.ts`, `frontend/src/renderer/src/features/reports/lib/reportMeta.test.ts`
- Create: `frontend/src/renderer/src/features/reports/store/reportModalStore.ts`, `frontend/src/renderer/src/features/reports/store/serverReportsStore.ts`, `frontend/src/renderer/src/features/reports/store/salinhaReportsStore.ts`, `frontend/src/renderer/src/features/reports/store/reportsStores.test.ts`
- Create: `frontend/src/renderer/src/features/reports/lib/reportsEventsStart.ts`, `frontend/src/renderer/src/features/reports/lib/reportsEventsStart.test.ts`

**Interfaces:**
- `FlagIcon` em `shared/ui/icons/actions.tsx` (SVG preenchido `currentColor`, `aria-hidden`, seguindo `docs/ai/exemplos/design.md`).
- `reportMeta.ts`: categorias por `targetType`, rótulos em português, `categoriesForTarget(type)`, `destinationsForTarget(target)` (mensagem em canal → `server` + `salinha`; mensagem em DM → só `salinha`; perfil com `serverId` → `salinha` + `server`; perfil global → só `salinha`), `isSensitiveCategory(category)` (`explicit_avatar` | `explicit_content`), `validateReportForm(...)`, `reportErrorMessage(err)`.
- `reportModalStore.ts`: `{ target: ReportModalTarget | null, openMessage(target), openProfile(target), close() }`.
- `serverReportsStore.ts`: lista por `serverId`, contagem de abertas `openCount`, `load(serverId, filter)`, `loadCount(serverId)`, `resolve(serverId, reportId, action, note)`.
- `salinhaReportsStore.ts`: `canManage`, `openCount`, `reports`, `loadSummary()`, `load(filter)`, `resolve(reportId, action, note)`.
- `reportsEventsStart.ts`: escuta `server:reports` (atualiza contagem/lista do servidor ativo) e `salinha:reports` (chama `loadSummary()` e recarrega a lista se carregada).

- [ ] Step 1: Escreva `reportMeta.test.ts`, `reportsStores.test.ts` e `reportsEventsStart.test.ts`.
- [ ] Step 2: Rode `node scripts/affected-tests.mjs loop` → FAIL.
- [ ] Step 3: Implemente `FlagIcon`, `ws.ts`, `api/reports.ts`, `reportMeta.ts`, stores, `reportsEventsStart.ts` e ligue em `main.tsx`.
- [ ] Step 4: Rode `node scripts/affected-tests.mjs loop` → PASS.
- [ ] Step 5: Commit `feat(denuncias): api, regras e estado no desktop`.

---

### Task 6: Desktop/Web — `<ReportModal />` e montagem no `AppShell`

**Files:**
- Create: `frontend/src/renderer/src/features/reports/components/ReportModal.tsx`, `frontend/src/renderer/src/features/reports/components/ReportModal.test.tsx`
- Modify: `frontend/src/renderer/src/app/AppShell.tsx`

**Interfaces:**
- Usa `Modal` de `shared/ui/Modal.tsx`, `Button` de `shared/ui/Button.tsx`, tokens `text-ds-*` e `focus-ring`.
- Prévia resumida do alvo (autor + trecho da mensagem, ou avatar + nome/@usuário do perfil).
- Seletor de destino (`Administradores do servidor` vs `Administração da Salinha`) quando ambos estiverem disponíveis; quando apenas Salinha estiver disponível (DM ou perfil global), mostra a nota informativa fixa.
- Lista de categorias em rádio acessível (`role="radiogroup"`), campo de detalhes (até 500 chars, obrigatório quando `other`), estado de envio (`loading`) e tradução de erros (`409 already_reported`, `429`, erro genérico).

- [ ] Step 1: Escreva `ReportModal.test.tsx` (render de mensagem em canal com 2 destinos, mensagem em DM só com Salinha, validação obrigatória de `other`, envio bem-sucedido fecha e dispara toast, erro `already_reported` mostra aviso específico).
- [ ] Step 2: Rode o teste → FAIL.
- [ ] Step 3: Implemente `ReportModal.tsx` e monte `<ReportModal />` em `AppShell.tsx`.
- [ ] Step 4: Rode `node scripts/affected-tests.mjs loop` → PASS.
- [ ] Step 5: Commit `feat(denuncias): modal de denuncia no desktop`.

---

### Task 7: Desktop/Web — Botões de denúncia na mensagem e no perfil

**Files:**
- Modify: `frontend/src/renderer/src/features/chat/lib/messageMenu.ts`, `frontend/src/renderer/src/features/chat/lib/messageMenu.test.ts`
- Modify: `frontend/src/renderer/src/features/chat/lib/messageItem.ts`, `frontend/src/renderer/src/features/chat/lib/messageItem.test.ts`
- Modify: `frontend/src/renderer/src/features/chat/components/MessageActionsBar.tsx`, `frontend/src/renderer/src/features/chat/components/MessageActionsBar.test.tsx`
- Modify: `frontend/src/renderer/src/features/chat/components/MessageItem.tsx`
- Create: `frontend/src/renderer/src/features/reports/components/ReportProfileButton.tsx`, `frontend/src/renderer/src/features/reports/components/ReportUserMenuItem.tsx`, `frontend/src/renderer/src/features/reports/components/ReportTriggers.test.tsx`
- Modify: `frontend/src/renderer/src/features/profile/components/UserProfileCard.tsx`, `frontend/src/renderer/src/features/profile/components/UserProfileCard.test.tsx` (se existir)
- Modify: `frontend/src/renderer/src/features/profile/components/UserContextMenu.tsx`, `frontend/src/renderer/src/features/profile/components/UserContextMenu.test.tsx`

**Interfaces:**
- Mensagem: `MessageMenuAction` ganha `'report'`. `messageMenuGroups` coloca `{ action: 'report', label: 'Denunciar mensagem', danger: true }` no último grupo (quando `canReport` for true). `canReportMessage(message, meId)` retorna false se `message.author_id === meId`, `Boolean(message.system_kind)` ou `isBotUser(message.author_id)`. Em `MessageItem.tsx`, `onReport` abre `useReportModalStore.getState().openMessage(...)` passando `serverId` quando for canal de servidor.
- Perfil (`UserProfileCard.tsx`): abaixo de `<CardFooter />` (ou ao lado em wrapper próprio sem mexer em `CardActions` para continuar aparecendo mesmo quando `isStranger` for true), renderiza `<ReportProfileButton ... />` quando `!view.isMe && !view.isBot`. Mantém `UserProfileCard.tsx` abaixo de 400 linhas.
- Menu de contexto (`UserContextMenu.tsx`): adiciona `<ReportUserMenuItem ... />` ao final de `StandardUserMenu` (não aparece para si mesmo nem bots). Mantém `UserContextMenu.tsx` abaixo de 400 linhas.

- [ ] Step 1: Escreva/atualize testes de `messageMenu`, `messageItem`, `MessageActionsBar`, `ReportTriggers` (botão no perfil inclusive para estranho, oculto para si mesmo e bots, clique abre `reportModalStore` com `serverId` quando no servidor) e `UserContextMenu`.
- [ ] Step 2: Rode os testes → FAIL.
- [ ] Step 3: Implemente as alterações nas entradas de chat e perfil.
- [ ] Step 4: Rode `node scripts/affected-tests.mjs loop` e verifique `wc -l` / `crap.mjs` nos arquivos tocados → PASS, CRAP ≤ 15 e todos < 400 linhas.
- [ ] Step 5: Commit `feat(denuncias): acoes de denunciar mensagem e perfil no desktop`.

---

### Task 8: Desktop/Web — Fila "Denúncias" em Configurações do servidor

**Files:**
- Create: `frontend/src/renderer/src/features/reports/components/ReportEvidenceCard.tsx`, `frontend/src/renderer/src/features/reports/components/ReportEvidenceCard.test.tsx`
- Create: `frontend/src/renderer/src/features/reports/components/ServerReportsSection.tsx`, `frontend/src/renderer/src/features/reports/components/ServerReportsSection.test.tsx`
- Modify: `frontend/src/renderer/src/features/servers/lib/serverSettingsNav.ts`, `frontend/src/renderer/src/features/servers/lib/serverSettingsNav.test.ts`
- Modify: `frontend/src/renderer/src/features/servers/components/ServerSettingsScreen.tsx`

**Interfaces:**
- `ReportEvidenceCard`: componente compartilhado entre a fila do servidor e a fila da Salinha.
  - Mostra categoria, data, denunciante, denunciado, detalhes do denunciante e o conteúdo do `evidence_snapshot` (trecho/anexos/sticker/GIF da mensagem ou avatar/banner/bio/links do perfil).
  - Quando `isSensitiveCategory(report.category)` e há imagem/avatar/banner, aplica blur + overlay `Conteúdo sensível ocultado` e botão `Mostrar imagem` / `Ocultar imagem`.
  - Links do snapshot renderizados apenas em `<code ...>` / texto plano + botão `Copiar link` (nunca `<a>` clicável).
  - Botões de ação (quando `report.status === 'open'`): campo opcional `Nota da resolução (opcional)`, `Resolver`, `Arquivar`; atalhos opcionais (`Ir para mensagem`, `Excluir mensagem`).
- `serverSettingsNav.ts`: nova seção `{ id: 'reports', label: 'Denúncias', anyOf: Perm.ADMINISTRATOR }`, após `bans` / `join-requests`.
- `ServerSettingsScreen.tsx`: registra `SECTION_VIEW['reports'] = ServerReportsSection`, carrega `openCount` quando `(access.perms & Perm.ADMINISTRATOR) !== 0` e passa em `badges={{ 'join-requests': pendingRequests, reports: openReports }}`.

- [ ] Step 1: Escreva `ReportEvidenceCard.test.tsx` (imagem sensível começa oculta e revela no clique; links não viram `<a href>`; clique em resolver/arquivar), `ServerReportsSection.test.tsx` (filtros, vazio, resolver remove/atualiza, erro com "Tentar de novo") e `serverSettingsNav.test.ts` (seção visível apenas para `ADMINISTRATOR`/dono).
- [ ] Step 2: Rode os testes → FAIL.
- [ ] Step 3: Implemente `ReportEvidenceCard.tsx`, `ServerReportsSection.tsx`, `serverSettingsNav.ts` e `ServerSettingsScreen.tsx`.
- [ ] Step 4: Rode `node scripts/affected-tests.mjs loop` → PASS.
- [ ] Step 5: Commit `feat(denuncias): fila de denuncias nas configuracoes do servidor`.

---

### Task 9: Desktop/Web — Fila da Salinha em Melhorias (`/melhorias/denuncias`)

**Files:**
- Create: `frontend/src/renderer/src/features/reports/pages/SalinhaReportsPage.tsx`, `frontend/src/renderer/src/features/reports/pages/SalinhaReportsPage.test.tsx`
- Modify: `frontend/src/renderer/src/features/improvements/lib/hub.ts`, `frontend/src/renderer/src/features/improvements/pages/ImprovementsHub.tsx`, `frontend/src/renderer/src/features/improvements/pages/ImprovementsHub.test.tsx` (se existir)
- Modify: `frontend/src/renderer/src/app/router.tsx`

**Interfaces:**
- `SALINHA_REPORTS_PATH = '/melhorias/denuncias'` em `hub.ts` e rota em `router.tsx` dentro de `<HubBackFrame>`.
- Em `ImprovementsHub.tsx`: quando `salinhaReportsStore.canManage === true`, mostra o card `Denúncias` com `FlagIcon`, descrição `Analise denúncias de mensagens e perfis enviadas para a equipe. Só o time vê este card.` e `stat` com quantidade em aberto (`N em aberto` / `Nenhuma em aberto`).
- `SalinhaReportsPage.tsx` (espelhando `AvisosPage.tsx`): se `!summaryLoaded`, aguarda; se `!canManage`, redireciona `<Navigate to={HUB_PATH} replace />`. Renderiza filtros por status (`Em aberto` / `Resolvidas` / `Arquivadas`) e tipo (`Todas` / `Mensagens` / `Perfis`) e lista de `<ReportEvidenceCard />`.

- [ ] Step 1: Escreva `SalinhaReportsPage.test.tsx` (redireciona quem não é do time tech; lista, filtra e resolve para quem é do time) e teste de visibilidade do card no `ImprovementsHub`.
- [ ] Step 2: Rode os testes → FAIL.
- [ ] Step 3: Implemente `SalinhaReportsPage.tsx`, `hub.ts`, `ImprovementsHub.tsx` e `router.tsx`.
- [ ] Step 4: Rode `node scripts/affected-tests.mjs loop` → PASS.
- [ ] Step 5: Commit `feat(denuncias): fila da administracao da Salinha em Melhorias`.

---

### Task 10: Verificação completa do PR 1

- [ ] Step 1: Confira todas as telas/modais novos no navegador (`yarn dev:web`) em 360 px, 768 px e 1280 px (toque, teclado, Esc, foco preso, imagens sensíveis ocultas, links não clicáveis).
- [ ] Step 2: Rode a skill `web-design-guidelines` nos arquivos de UI alterados/criados.
- [ ] Step 3: Rode `node scripts/affected-tests.mjs pr` (e `node scripts/check-design.mjs` / `node scripts/check-structure.mjs` / `node scripts/crap.mjs`) e guarde a saída completa (CRAP antes/depois, zero god files acima de 400 linhas).
- [ ] Step 4: Rode revisão de código em subagente (`superpowers:requesting-code-review`) com contexto limpo contra a spec e o plano; corrija qualquer problema apontado.
- [ ] Step 5: Confirme que os textos da UI estão aprovados e **peça confirmação explícita ao usuário antes de dar push e abrir o PR 1** (`feat(denuncias): denunciar mensagens e perfis`, base `develop`).

---

## PR 2: Android (`mobile/`)

> Criado na branch `feat/denuncia-mensagem-perfil-app` a partir da branch do PR 1.

### Task 11: Mobile — cliente API, metadados, store e sync em tempo real

**Files:**
- Create: `mobile/src/features/reports/api/reports.ts`
- Create: `mobile/src/features/reports/lib/reportMeta.ts`, `mobile/src/features/reports/lib/reportMeta.test.ts` (cópia adaptada do desktop)
- Create: `mobile/src/features/reports/store/serverReportsStore.ts`, `mobile/src/features/reports/store/serverReportsStore.test.ts`
- Create: `mobile/src/features/reports/hooks/useReportsSync.ts`, `mobile/src/features/reports/hooks/useReportsSync.test.ts`
- Modify: onde os hooks de sync WS do app são montados (`mobile/app/(app)/_layout.tsx` ou equivalente ao lado de `useJoinRequestsSync`) e `mobile/src/features/auditlog/` (`api/auditLog.ts`, `lib/auditActions.ts`, `components/AuditActionIcon.tsx` para os novos eventos de auditoria).

- [ ] Step 1: Escreva testes Jest para `reportMeta`, `serverReportsStore` e `useReportsSync`.
- [ ] Step 2: Rode `cd mobile && yarn test` → FAIL.
- [ ] Step 3: Implemente os arquivos em `mobile/src/features/reports/` (com comentário `Cópia do desktop (...): mantenha os dois iguais`) e atualize `auditlog/`.
- [ ] Step 4: Rode `cd mobile && yarn typecheck && yarn test` → PASS.
- [ ] Step 5: Commit `feat(mobile): estado e regras de denuncias`.

---

### Task 12: Mobile — folha modal `<ReportSheet />`

**Files:**
- Create: `mobile/src/features/reports/components/ReportSheet.tsx`, `mobile/src/features/reports/components/ReportSheet.test.tsx`

**Interfaces:**
- Folha modal usando `ModalSheet` e `Button` de `mobile/src/shared/ui/`.
- Mesmas categorias, destino (`Administradores do servidor` vs `Administração da Salinha`), validação de `other` e tradução de erros (`already_reported`, `429`, erro genérico) do desktop.

- [ ] Step 1: Escreva `ReportSheet.test.tsx` cobrindo seleção de destino, categoria `other` exigindo detalhes, envio e erros.
- [ ] Step 2: Rode Jest → FAIL.
- [ ] Step 3: Implemente `ReportSheet.tsx`.
- [ ] Step 4: Rode `cd mobile && yarn typecheck && yarn test` → PASS.
- [ ] Step 5: Commit `feat(mobile): folha de envio de denuncia`.

---

### Task 13: Mobile — botões de denúncia na mensagem e no perfil

**Files:**
- Modify: `mobile/src/features/chat/lib/messageMenu.ts`, `mobile/src/features/chat/lib/messageMenu.test.ts`
- Modify: `mobile/src/features/chat/hooks/useMessageActions.ts`
- Modify: `mobile/src/features/chat/components/MessageActionsLayer.tsx`, `mobile/src/features/chat/components/ChatScreen.actions.test.tsx`
- Modify: `mobile/src/features/profile/components/PersonSheet.tsx`, `mobile/src/features/profile/components/PersonSheet.test.tsx`
- Modify: `mobile/src/features/profile/components/ProfileActions.tsx`, `mobile/src/features/profile/components/ProfileActions.test.tsx`

**Interfaces:**
- Mensagem: adiciona `'report'` em `MessageMenuAction` com `{ action: 'report', label: 'Denunciar mensagem', danger: true }` quando não for própria mensagem, bot nem mensagem de sistema. `MessageActionsLayer` abre `ReportSheet`.
- Perfil:
  - Em `PersonSheet`: adiciona item `Denunciar perfil` (`flag-outline`, `tone="danger"`), que abre o painel/folha `ReportSheet`.
  - Em `ProfileActions`: mesmo quando `isStranger(profile.relationship)` é true (ex.: aberto do rank global), exibe botão `Denunciar perfil` para usuários não-bot e não-me (sem ocultar atrás de `isStranger`!).

- [ ] Step 1: Atualize testes de `messageMenu`, `ChatScreen.actions`, `PersonSheet` e `ProfileActions` (incluindo perfil desconhecido).
- [ ] Step 2: Rode Jest → FAIL.
- [ ] Step 3: Implemente as entradas no chat e no perfil.
- [ ] Step 4: Rode `cd mobile && yarn typecheck && yarn test` → PASS.
- [ ] Step 5: Commit `feat(mobile): acoes de denunciar mensagem e perfil`.

---

### Task 14: Mobile — seção "Denúncias" nas configurações do servidor

**Files:**
- Modify: `mobile/src/features/servers/lib/serverSettingsNav.ts`, `mobile/src/features/servers/lib/appServerSettings.ts` (adicionar `'reports'`)
- Modify: `mobile/src/features/servers/components/settings/ServerSettingsHome.tsx`, `mobile/src/features/servers/components/settings/ServerSettingsSectionScreen.tsx`, `mobile/src/features/servers/components/settings/ServerSettingsScreens.test.tsx`
- Create: `mobile/src/features/reports/components/ServerReportsSection.tsx`, `mobile/src/features/reports/components/ServerReportsSection.test.tsx`

**Interfaces:**
- Selo de contagem de denúncias abertas no `ServerSettingsHome` quando tem `Perm.ADMINISTRATOR`.
- `ServerReportsSection`: filtros (`Em aberto`, `Resolvidas`, `Arquivadas`), spoiler de imagem sensível (`Mostrar imagem` / `Ocultar imagem`), links como texto copiável com `expo-clipboard`, botões `Resolver` e `Arquivar`.

- [ ] Step 1: Escreva `ServerReportsSection.test.tsx` e atualize `ServerSettingsScreens.test.tsx`.
- [ ] Step 2: Rode Jest → FAIL.
- [ ] Step 3: Implemente `ServerReportsSection.tsx` e integre no nav/telas de configurações do servidor.
- [ ] Step 4: Rode `cd mobile && yarn typecheck && yarn test` → PASS.
- [ ] Step 5: Commit `feat(mobile): fila de denuncias nas configuracoes do servidor`.

---

### Task 15: Verificação completa do PR 2

- [ ] Step 1: Rode `node scripts/affected-tests.mjs pr` (e `cd mobile && yarn typecheck && yarn test`) e guarde a saída verde.
- [ ] Step 2: Rode revisão de código em subagente (`superpowers:requesting-code-review`) contra a spec e o plano.
- [ ] Step 3: **Peça confirmação explícita ao usuário antes de dar push e abrir o PR 2** (`feat(mobile): denunciar mensagens e perfis`, base `develop`, `Closes #792`).
