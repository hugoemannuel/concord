# Plano — Restringir notificações e gestão de pedidos de entrada a administradores (Issue #999)

- **Issue:** https://github.com/hugoemannuel/salinha/issues/999
- **Base:** `upstream/develop` (`80217d79a`)
- **Branch:** `fix/restringir-pedidos-entrada-administrador`
- **Worktree:** `.superpowers/worktrees/issue-999`

## Decisões (alinhadas em sessão de grill)

1. **Alcance da restrição:** restringir **tudo** relacionado a pedidos de entrada para **`Administrador` (`permission.Administrator` / `Perm.ADMINISTRATOR`)** — seguindo o mesmo padrão da seção **Denúncias** (`reports`). O dono do servidor (`owner_id`) recebe todos os bits via `permission.All`, ficando incluído automaticamente.
   - Selo vermelho no ícone do servidor e faixa no topo da lista de canais (`GET /api/join-requests/counts`).
   - Evento em tempo real `server:join_requests` no WebSocket.
   - Aba **Pedidos de entrada** nas configurações do servidor (desktop/web e mobile).
   - Rotas `GET /api/servers/:id/join-requests`, `POST /api/servers/:id/join-requests/:requestId/approve` e `POST /api/servers/:id/join-requests/:requestId/decline`.
   - Histórico de má conduta e autorização de provas ligadas a pedido pendente (`GET /api/servers/:id/join-requests/:requestId/conduta` e `AuthorizeProof`).
2. **Paridade e lacunas encontradas:** incluir backend, desktop/web (`frontend/`), app Android (`mobile/`), documentação (`docs/CARGOS.md`, `docs/ajuda/`, `site/ajuda/`, `site/dev/`) e `changelog/pending/` no mesmo PR, aproveitando para corrigir duas lacunas de cliente descobertas na investigação:
   - Desktop: `endSessionState()` (`sessionEnd.ts`) não limpava `usePendingCountsStore` nem `useJoinRequestsStore` ao sair da conta.
   - Mobile: `useJoinRequestsSync.ts` não recarregava `usePendingCountsStore` ao receber `server:permissions:invalidate`.

## Arquitetura

- Segue integralmente o padrão já existente de **Denúncias** (`reports`), sem novas dependências, sem migrations e sem necessidade de novo ADR.

## Baseline de tamanho e CRAP

Todos os arquivos alterados estão bem abaixo do limite de 400 linhas (nenhum god file):

| Arquivo | Linhas |
|---|---|
| `backend/internal/joinrequest/counts.go` | 63 |
| `backend/internal/joinrequest/handler.go` | 167 |
| `backend/internal/platform/websocket/join_request_events.go` | 31 |
| `backend/internal/conduta/service.go` | 263 |
| `backend/internal/apidoc/ops_server.go` | 113 |
| `backend/internal/mcp/tools_invites.go` | 91 |
| `frontend/src/renderer/src/features/servers/lib/serverSettingsNav.ts` | 130 |
| `frontend/src/renderer/src/features/servers/components/ServerSettingsScreen.tsx` | 202 |
| `frontend/src/renderer/src/features/servers/lib/serverRailView.ts` | 35 |
| `frontend/src/renderer/src/features/joinrequests/store/pendingCountsStore.ts` | 30 |
| `frontend/src/renderer/src/features/joinrequests/store/joinRequestsStore.ts` | 37 |
| `frontend/src/renderer/src/features/auth/store/sessionEnd.ts` | 21 |
| `mobile/src/features/servers/lib/serverSettingsNav.ts` | 131 |
| `mobile/src/features/joinrequests/hooks/useJoinRequestsSync.ts` | 48 |
| `mobile/src/features/joinrequests/store/joinRequestsStore.ts` | 38 |
| `mobile/src/features/joinrequests/store/pendingCountsStore.ts` | 30 |
| `mobile/src/features/servers/hooks/useResetOnSignOut.ts` | 72 |

**CRAP baseline das funções que serão tocadas (limite 15):**
- Todas as funções a alterar já estavam ≤ 12.0 no baseline (pior caso: `ServerSettingsContent` 12.0, `onKey` 12.0, `Service.AuthorizeProof` 8.0, `handle` no mobile 7.0).
- **Atenção:** `Repository.CountPending` (`counts.go:16`, CRAP 20.0 sem Postgres) **não será tocada**.

### CRAP final das funções tocadas (limite 15)

| Local | Função | Complexidade | Cobertura | CRAP |
|---|---|---|---|---|
| `backend/internal/conduta/service.go:205` | `Service.RequestHistory` | 4 | 88% | 4.0 |
| `backend/internal/conduta/service.go:222` | `Service.AuthorizeProof` | 8 | 92% | 8.0 |
| `backend/internal/joinrequest/counts.go:46` | `Handler.Counts` | 5 | 100% | 5.0 |
| `backend/internal/joinrequest/handler.go:96` | `Handler.manager` | 4 | 80% | 4.1 |
| `backend/internal/platform/websocket/join_request_events.go:13` | `Hub.PublishJoinRequestsChanged` | 2 | 80% | 2.0 |
| `frontend/src/renderer/src/features/auth/store/sessionEnd.ts:16` | `endSessionState` | 1 | 100% | 1.0 |
| `frontend/src/renderer/src/features/joinrequests/store/joinRequestsStore.ts:18` | `<anônima>` | 1 | 100% | 1.0 |
| `frontend/src/renderer/src/features/joinrequests/store/joinRequestsStore.ts:25` | `reset` | 1 | 100% | 1.0 |
| `frontend/src/renderer/src/features/joinrequests/store/pendingCountsStore.ts:17` | `<anônima>` | 1 | 100% | 1.0 |
| `frontend/src/renderer/src/features/joinrequests/store/pendingCountsStore.ts:19` | `reset` | 1 | 100% | 1.0 |
| `frontend/src/renderer/src/features/servers/components/ServerSettingsScreen.tsx:90` | `ServerSettingsContent` | 3 | 0% | 12.0 |
| `mobile/src/features/joinrequests/hooks/useJoinRequestsSync.ts:21` | `handle` | 8 | 92% | 8.0 |
| `mobile/src/features/joinrequests/store/joinRequestsStore.ts:19` | `<anônima>` | 1 | 93% | 1.0 |
| `mobile/src/features/joinrequests/store/joinRequestsStore.ts:26` | `reset` | 1 | 100% | 1.0 |
| `mobile/src/features/servers/hooks/useResetOnSignOut.ts:36` | `useResetOnSignOut` | 1 | 100% | 1.0 |
| `mobile/src/features/servers/hooks/useResetOnSignOut.ts:38` | `<anônima>` | 2 | 100% | 2.0 |

`✅ Nenhuma função tocada acima do limite.` (16/16 funções tocadas medidas, máximo 12.0). A função não tocada `Repository.CountPending` (`backend/internal/joinrequest/counts.go:16`, 0% sem Postgres, CRAP 20.0) foi apenas reportada como aviso.

## Tarefas (TDD)

- [x] **Tarefa 1 (backend):** atualizar testes (`counts_test.go`, `handler_test.go`, `join_request_events_test.go`, `conduta/service_test.go`, `conduta/handler_test.go`), confirmar vermelho, trocar `permission.ManageServer` → `permission.Administrator` em `counts.go`, `handler.go`, `join_request_events.go`, `conduta/service.go`, atualizar `apidoc/ops_server.go` e `mcp/tools_invites.go`, regerar `site/dev/` (`node scripts/dev-docs.mjs`) e validar `go vet ./...` + testes.
- [x] **Tarefa 2 (frontend desktop/web):** atualizar testes (`serverSettingsNav.test.ts`, `pendingCountsStore.test.ts`, `joinRequestsStore.test.ts`, `sessionEnd.test.ts`), confirmar vermelho, atualizar `serverSettingsNav.ts`, `ServerSettingsScreen.tsx`, `serverRailView.ts`, adicionar `reset()` em `pendingCountsStore.ts` e `joinRequestsStore.ts`, ligar em `sessionEnd.ts` e validar `vitest` + `typecheck`.
- [x] **Tarefa 3 (mobile Android):** atualizar testes (`serverSettingsNav.test.ts`, `appServerSettings.test.ts`, `ServerSettingsScreens.test.tsx`, `useJoinRequestsSync.test.ts`, `joinRequestsStore.test.ts`), confirmar vermelho, atualizar `serverSettingsNav.ts`, `useJoinRequestsSync.ts` (tratar `server:permissions:invalidate`), `pendingCountsStore.ts`, adicionar `reset()` em `joinRequestsStore.ts`, ligar em `useResetOnSignOut.ts` e validar `jest` + `typecheck`.
- [x] **Tarefa 4 (docs, Central de Ajuda e changelog):** atualizar `docs/CARGOS.md`, `docs/ajuda/servidores/cargos-e-permissoes.md`, `docs/ajuda/servidores/membros-convites-e-moderacao.md`, `docs/ajuda/basico/convites.md`, regerar `site/ajuda/` (`node scripts/ajuda-docs.mjs`) e criar `changelog/pending/2026-12-28-restringir-pedidos-entrada-administrador.md`.
- [x] **Tarefa 5 (verificação e code review):** rodar `node scripts/affected-tests.mjs pr --base upstream/develop`, `node --test scripts/ajuda-docs.test.mjs`, `node --test scripts/dev-docs.test.mjs`, registrar a tabela final de CRAP neste plano e rodar revisão de código em subagente com contexto limpo (**Aprovado**, 0 bloqueantes/importantes).

## Revisão e verificação

- **Code review (subagente com contexto limpo):** **Aprovado** — 0 achados bloqueantes, 0 importantes; apenas sugestões opcionais de comentários/nomenclatura.
- **Verificação:**
  - `node scripts/dev-docs.test.mjs`: 12/12 passaram.
  - `node scripts/ajuda-docs.test.mjs`: 8/8 passaram.
  - `affected-tests.mjs pr --base upstream/develop`: `go vet ./...`, `frontend typecheck` + `vitest` (1872/1872 test files ativos, 16890 testes), `mobile typecheck` + `jest` (743/743 suites, 4916 testes), `publish-changelog --check`, `check-migrations`, `check-structure`, `check-design` e `crap` (16/16 funções tocadas ≤ 15) passaram.
  - Falhas pré-existentes/de ambiente fora do escopo: `internal/apperrors` (`TestTranslateNaoSaiDaPasta`, privilégio de symlink no Windows), `internal/platform/database` (`TestConnectWithRetryKeepsTryingUntilDeadline`, timing 849ms vs ~1,2s) e 2 testes em `scripts/release-win.test.mjs` (saída bash vazia no sandbox).
- **E2E Docker + Playwright ([e2e-pedidos-entrada-administrador.mjs](../../../scripts/e2e-pedidos-entrada-administrador.mjs)):** **E2E FULL: TUDO CERTO!** (Postgres 17.11 no Docker + backend Go + WebSocket real + bundle Vite web + Chromium via Playwright, 0 erros de página).
  - API + WebSocket (`server:join_requests`, `/join-requests/counts`, `GET join-requests`, `conduta`, `approve`, `decline`): liberado para dono e `Admin` (`ADMINISTRATOR`), bloqueado (`403 missing_permission`) e silencioso no WS para `Gerente` (`MANAGE_SERVER`) e membro comum.
  - UI Playwright: membro e gerente sem selo vermelho, sem faixa e sem seção `Pedidos de entrada`; admin e dono com selo, faixa e gestão completa; rebaixar/restaurar `Admin` remove/restaura selo, faixa e seção em tempo real; aprovação de `CandUm` e recusa de `CandDois` refletidas em tempo real e na API; logout de admin + login de membro na mesma página sem vazamento; responsivo sem overflow horizontal em `768 px` e `360 px`.
  - Evidências gravadas em `C:\Users\aguer\OneDrive\Documentos\Evidencias\pedidos-entrada-admin-screenshots\` e `C:\Users\aguer\OneDrive\Documentos\Evidencias\e2e-pedidos-entrada-administrador.webm`.
