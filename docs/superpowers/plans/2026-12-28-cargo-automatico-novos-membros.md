# Plano — Atribuição automática de cargos a novos membros (Issue #975)

- **Issue:** https://github.com/hugoemannuel/salinha/issues/975
- **Spec:** [2026-12-28-cargo-automatico-novos-membros-design.md](../specs/2026-12-28-cargo-automatico-novos-membros-design.md)
- **Base:** `develop` (`ca684ae76`)
- **Branch:** `feat/cargo-automatico-novos-membros`

## Baseline de tamanho e CRAP

- `backend/internal/role/service.go`: 389 linhas antes → **398 linhas** depois (≤ 400).
- Demais arquivos alterados: todos abaixo de 400 linhas.

### CRAP final das funções tocadas (limite 15)

| Arquivo | Função | Complexidade | Cobertura | CRAP |
|---|---|---|---|---|
| `backend/cmd/wire_core.go:27` | `app.wireCore` | 3 | 0% | 12.0 |
| `backend/internal/mcp/permissions.go:61` | `shapeRole` | 2 | 100% | 2.0 |
| `backend/internal/mcp/tools_roles.go:37` | `look` | 5 | 100% | 5.0 |
| `backend/internal/permission/repository.go:21` | `scanRole` | 1 | 0% | 2.0 |
| `backend/internal/role/audit.go:38` | `roleChanges` | 1 | 100% | 1.0 |
| `backend/internal/role/model.go:54` | `Input.changesIdentity` | 5 | 100% | 5.0 |
| `backend/internal/role/repository.go:23` | `scan` | 1 | 0% | 2.0 |
| `backend/internal/role/repository.go:70` | `insertRole` | 2 | 0% | 6.0 |
| `backend/internal/role/repository.go:96` | `Repository.Update` | 1 | 0% | 2.0 |
| `backend/internal/role/service.go:84` | `Service.Create` | 12 | 96% | 12.0 |
| `backend/internal/role/service.go:121` | `Service.Update` | 9 | 90% | 9.1 |
| `backend/internal/role/service.go:157` | `checkEditable` | 9 | 100% | 9.0 |
| `backend/internal/role/service.go:172` | `apply` | 9 | 100% | 9.0 |
| `backend/internal/server/admit.go:55` | `Service.AddJoinStep` | 4 | 100% | 4.0 |
| `backend/internal/role/auto_assign.go:14` | `checkAutoAssign` | 5 | 100% | 5.0 |
| `backend/internal/role/auto_assign.go:28` | `checkAutoAssignToggle` | 8 | 82% | 8.4 |
| `backend/internal/role/auto_assign.go:47` | `nextPermissions` | 2 | 100% | 2.0 |
| `backend/internal/role/auto_assign.go:57` | `Repository.AssignAutoRoles` | 1 | 0% | 2.0 |
| `frontend/.../PermissionSwitches.tsx:22` | `computeItemState` | 8 | 100% | 8.0 |
| `frontend/.../PermissionSwitches.tsx:72` | `PermissionSwitches` | 1 | 98% | 1.0 |
| `frontend/.../RoleDisplayTab.tsx:14` | `RoleDisplayTab` | 7 | 100% | 7.0 |
| `frontend/.../RoleEditor.tsx:135` | `RoleEditor` | 9 | 72% | 10.8 |
| `frontend/.../lib/roleEdits.ts:33` | `roleDraft` | 10 | 100% | 10.0 |
| `frontend/.../lib/roleEdits.ts:48` | `roleInputFor` | 7 | 100% | 7.0 |
| `frontend/.../lib/roleAutoAssign.ts:21` | `autoAssignFieldState` | 7 | 100% | 7.0 |
| `frontend/.../lib/roleAutoAssign.ts:41` | `adminPermBlockedReason` | 2 | 100% | 2.0 |
| `mobile/.../roles/PermissionList.tsx:20` | `PermissionList` | 1 | 100% | 1.0 |
| `mobile/.../roles/RoleDisplayTab.tsx:12` | `RoleDisplayTab` | 7 | 71% | 8.1 |
| `mobile/.../roles/RoleEditorScreen.tsx:97` | `TabBody` | 4 | 100% | 4.0 |
| `mobile/.../lib/permissionSwitches.ts:10` | `computeItemState` | 8 | 100% | 8.0 |
| `mobile/.../lib/roleEdits.ts:34` | `roleDraft` | 12 | 100% | 12.0 |
| `mobile/.../lib/roleEdits.ts:49` | `roleInputFor` | 8 | 100% | 8.0 |
| `mobile/.../lib/roleAutoAssign.ts:22` | `autoAssignFieldState` | 7 | 100% | 7.0 |
| `mobile/.../lib/roleAutoAssign.ts:42` | `adminPermBlockedReason` | 2 | 100% | 2.0 |

`✅ Nenhuma função tocada acima do limite.` (44/44 funções medidas, máximo 12.0).

## Tarefas (TDD)

- [x] **Tarefa 1 (estrutural):** suportar múltiplos `JoinStep` em `internal/server` (`AddJoinStep`) e atualizar `cmd/wire_boasvindas.go` (commit `ef1a393`).
- [x] **Tarefa 2 (backend):** migration `000315_cargo_automatico`, `permission.Role.AutoAssign`, `internal/role/auto_assign.go`, regras/erros/auditoria/handler/repository/wiring, `apidoc` e `mcp` (+ `site/dev/`) com testes unitários e DB.
- [x] **Tarefa 3 (desktop/web):** `roleAutoAssign.ts`, `roleEdits.ts`, `permissions.ts`, `api/roles.ts`, `RoleDisplayTab.tsx`, `PermissionSwitches.tsx`, `RoleEditor.tsx`, `auditDetails.ts` com testes TDD e revisão `web-design-guidelines`.
- [x] **Tarefa 4 (mobile):** paridade em `mobile/src/features/servers/` e `mobile/src/features/auditlog/lib/auditDetails.ts` com testes TDD.
- [x] **Tarefa 5 (docs/ajuda):** atualizar `docs/CARGOS.md`, `docs/ajuda/servidores/cargos-e-permissoes.md` e regerar `site/ajuda/`.
- [x] **Tarefa 6 (verificação e revisão):** `check-migrations.mjs`, `ajuda-docs.test.mjs`, `affected-tests.mjs pr --base develop` (CRAP ≤ 15 em 44/44 funções tocadas) e code review em subagente com contexto limpo (**Aprovado**, 0 bloqueantes/importantes).
