# Plano: painel do time em `/admin` (base, visão geral, usuários, servidores, auditoria)

ADR: [0097](../../adr/0097-painel-do-time-em-admin.md). Migrations 000251 (auditoria) e
000252 (suspensão). Branch `feat/admin-painel-do-time`.

## Contrato da API (todas com `authMiddleware` + `admin.RequireTeam`: quem não é do time recebe 404)

| Método e rota | Resposta |
|---|---|
| `GET /api/admin/acesso` | `{ "ok": true }` |
| `GET /api/admin/visao-geral` | `Overview` (abaixo), 30 s de cache |
| `GET /api/admin/usuarios?q=&pagina=1` | `{ users: UserRow[], has_more }` (25 por página) |
| `GET /api/admin/usuarios/:id` | `UserDetail` |
| `POST /api/admin/usuarios/:id/confirmar-email` | `{ changed }` |
| `POST /api/admin/usuarios/:id/encerrar-sessoes` | `{ changed: true }` |
| `POST /api/admin/usuarios/:id/suspender` `{ motivo? }` | `{ changed }` |
| `POST /api/admin/usuarios/:id/reativar` | `{ changed }` |
| `PUT /api/admin/usuarios/:id/fundador` | `{ changed }` |
| `DELETE /api/admin/usuarios/:id/fundador` | `{ changed }` |
| `GET /api/admin/servidores?q=&pagina=1` | `{ servers: ServerRow[], has_more }` |
| `GET /api/admin/servidores/:id` | `ServerDetail` |
| `GET /api/admin/auditoria?ator=&acao=&antes=` | `{ entries: AuditEntry[], has_more }` (50 por vez; `antes` = id da última) |
| `GET /api/admin/auditoria/filtros` | `{ actors: Person[], actions: string[] }` |

Erros: `{ error }` com 400 (`invalid`), 403 (ação recusada pelas travas), 404 (conta/servidor não existe).

## Tarefas (TDD em cada uma)

1. Estrutural (front): `PanelTabBar` → `shared/ui/TabBar.tsx` (ids por prop) e `tabKeys` →
   `shared/lib/tabKeys.ts`; `StatTile`/`TileGrid` → `shared/ui/StatTile.tsx`. Observabilidade
   passa a importar de lá. Nenhum comportamento muda.
2. Migration 000251 `admin_audit_log`; `internal/admin/audit_*.go` (`AuditLog.Record`, listagem com
   filtros, filtros disponíveis). Testes de banco.
3. Migration 000252 `users.suspended_at`; `auth`: `ErrAccountSuspended` (envolve
   `ErrSessionRevoked`), `TokenVersion` devolve suspensa, cache guarda o erro, login responde 403,
   `Service.Suspend/Reactivate` (grava e derruba as sessões). Testes de unidade e de banco.
4. `badge/founder.go`: `GrantFounder`/`RevokeFounder` (dev_badge_users + user_badges 'criador').
5. `admin`: `team.go` (RequireTeam), `overview*.go` (contagens + cache), `users_*.go` (busca e
   detalhe), `servers_*.go` (busca e detalhe), `actions.go` (travas + chamada ao dono + auditoria),
   `handler*.go`, `routes.go`. `cmd/wire_admin.go` + uma linha em `wire.go`.
6. Front `features/admin`: registro `lib/adminTabs.tsx`, página `pages/AdminPage.tsx`, abas
   `components/{overview,users,servers,audit}/`, `api/`, `hooks/`, lógica em `lib/`.
   Rota em `app/router.tsx`, card no hub de Melhorias, link de ida e volta com `/observabilidade`.
7. Login: mensagem do 403 (desktop/web e Android).
8. Docs: `HOSPEDAGEM.md` (painel do time; SQL como plano B), changelog pendente.
9. Verificação: `affected-tests pr`, `check-migrations`, backend no ar + `curl`, telas em 360/768/1280.

Segue o padrão do repo (monólito modular, registro de abas); o ADR registra o que é novo
(acesso, modelo de leitura, auditoria, suspensão).
