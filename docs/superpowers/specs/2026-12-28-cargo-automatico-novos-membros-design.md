# Atribuição automática de cargos a novos membros (Issue #975)

- **Data:** 2026-12-28
- **Issue:** https://github.com/hugoemannuel/salinha/issues/975
- **Branch:** `feat/cargo-automatico-novos-membros`
- **Base:** `develop` (`ca684ae76`)

## Objetivo

Adicionar uma opção de configuração nos cargos do servidor para que todo novo
membro receba automaticamente esse cargo ao entrar, com trava de segurança para
que apenas administradores (ou o dono) possam configurá-la e nunca possa ser
aplicada a cargos com permissão de Administrador.

## Decisões (alinhadas em sessão de grilling)

1. **Múltiplos cargos independentes:** vários cargos do mesmo servidor podem ter
   `auto_assign = true`; todo novo membro recebe todos eles ao entrar.
2. **Quem pode ligar/desligar:** apenas o **dono do servidor** ou membros com a
   permissão **Administrador** (respeitando também a hierarquia normal de
   cargos). Quem tem apenas `Gerenciar cargos` vê a opção desabilitada com
   motivo e recebe `403` (`auto_assign_admin_only`) se tentar alterá-la, mas
   ainda consegue editar os demais campos do cargo sem tocar em `auto_assign`.
3. **Bloqueio mútuo com permissão `Administrador`:**
   - Não é possível ligar `auto_assign` em cargo que possua o bit
     `ADMINISTRATOR` (`400`, `auto_assign_admin_role`).
   - Não é possível ligar o bit `ADMINISTRATOR` em cargo que esteja com
     `auto_assign` ativo (`400`, `auto_assign_admin_role`).
   - Desligar `auto_assign` e ligar `ADMINISTRATOR` no mesmo `PATCH` é permitido
     (o estado final não viola a regra).
   - Cargos fixos (`@everyone`, `Bots`) e cargos gerenciados de bot
     (`bot_id != null`) nunca podem ser automáticos.
   - Defesa em profundidade em 3 camadas: validação no serviço Go, `CHECK`
     constraint no Postgres e filtro na SQL de atribuição na entrada.
4. **Alcance e momento da atribuição:**
   - Não retroativo: vale apenas para quem entra depois da opção ser ativada.
   - Imediato na entrada, dentro da mesma transação que grava `server_members`
     (cobre convite direto, link/código de convite, pedido de entrada aprovado e
     entrada silenciosa do servidor oficial). Em servidores com Boas-vindas e
     Regras, o `rules_gate` continua bloqueando ações até o aceite das regras.
   - Bots excluídos (`NOT u.is_bot` na SQL; `AdmitBot` e `AddMemberIfMissing` não
     passam pelos passos de entrada humana).
5. **Escopo completo:** Backend Go + Desktop/Web (`frontend/`) + Mobile Android
   (`mobile/`) + Registro de auditoria + API/MCP + `docs/CARGOS.md` + Central de
   Ajuda (`docs/ajuda/` e `site/ajuda/`).

## Arquitetura

Não é necessário novo ADR: a solução reutiliza o padrão de campos em `roles`
(`mentionable`, ADR 0065), o mecanismo transacional `JoinStep` de
`internal/server` (estendido para múltiplos passos via `AddJoinStep`), o
espelhamento desktop/mobile de `roleEdits` e `permissionSwitches`, e a
auditoria via `audit.Diff`.

### Banco de dados
- `backend/migrations/000315_cargo_automatico.{up,down}.sql`: coluna
  `auto_assign BOOLEAN NOT NULL DEFAULT FALSE` e constraint
  `roles_auto_assign_safe_check` garantindo
  `NOT auto_assign OR (NOT is_default AND NOT is_system AND bot_id IS NULL AND (permissions & 128) = 0)`.

### Backend Go
- `backend/internal/server/{service,admit}.go` e `cmd/wire_boasvindas.go`:
  suporte a múltiplos `JoinStep` via `AddJoinStep`.
- `backend/internal/permission/{compute,repository}.go`: campo `AutoAssign`.
- `backend/internal/role/auto_assign.go`: validação pura `checkAutoAssign`,
  helper `nextPermissions` e método `Repository.AssignAutoRoles`.
- `backend/internal/role/{model,repository,service,handler,audit}.go`:
  integração do campo, erros `ErrAutoAssignAdminOnly`/`ErrAutoAssignAdminRole`,
  persistência e auditoria.
- `backend/cmd/wire_core.go`: registra `a.roleRepository.AssignAutoRoles` via
  `AddJoinStep`.
- `backend/internal/apidoc/ops_role.go`, `backend/internal/mcp/tools_roles.go`
  e `backend/internal/mcp/permissions.go`: exposição na API e MCP.

### Frontend Desktop/Web (`frontend/`)
- `features/servers/lib/roleAutoAssign.ts`: textos aprovados e regras puras
  `autoAssignFieldState` e `adminPermBlockedReason`.
- `features/servers/lib/permissions.ts`, `api/roles.ts`, `lib/roleEdits.ts`:
  campo e mensagens de erro.
- `features/servers/components/RoleDisplayTab.tsx`: toggle abaixo de
  "Permitir que qualquer pessoa mencione este cargo".
- `features/servers/components/PermissionSwitches.tsx`: bloqueio do switch
  `Administrador` com motivo visível (sem depender de hover).
- `features/servers/components/RoleEditor.tsx`: liga `canAdmin` e
  `adminBlockedReason`.
- `features/auditlog/lib/auditDetails.ts`: rótulo `auto_assign`.

### Mobile Android (`mobile/`)
- Mesmos módulos espelhados em `mobile/src/features/servers/` e
  `mobile/src/features/auditlog/lib/auditDetails.ts`.

### Documentação
- `docs/CARGOS.md`
- `docs/ajuda/servidores/cargos-e-permissoes.md` e `site/ajuda/` (via
  `node scripts/ajuda-docs.mjs`).

## Textos aprovados

| Local | Texto |
|---|---|
| Toggle na aba Exibição (Desktop e Mobile) | `Atribuir automaticamente a novos membros` |
| Descrição do toggle | `Todo novo membro recebe este cargo ao entrar no servidor.` |
| Bloqueio quando o cargo tem Administrador | `Cargos com permissão de Administrador não podem ser atribuídos automaticamente.` |
| Bloqueio quando o editor não é Administrador | `Apenas administradores podem configurar esta opção.` |
| Dica no switch Administrador (aba Permissões) | `Desative a atribuição automática na aba Exibição para habilitar Administrador.` |
| Registro de auditoria (`auto_assign`) | `Atribuir a novos membros` (`Sim` / `Não`) |
| Erro `auto_assign_admin_only` (403) | `Apenas administradores podem configurar a atribuição automática de cargos.` |
| Erro `auto_assign_admin_role` (400) | `Cargos com permissão de Administrador não podem ser atribuídos automaticamente.` |

## Comportamento responsivo e acessibilidade

- **360 px:** o card na aba Exibição empilha título, descrição e motivo ao lado
  do `Switch` com `min-w-0`, sem estouro horizontal; aviso de bloqueio no switch
  Administrador aparece em texto visível (não só em tooltip `title`).
- **768 px e 1280 px:** alinha-se exatamente aos cards de "Exibir membros
  separadamente" e "Permitir que qualquer pessoa mencione este cargo".
- **Teclado e leitor de tela:** usa `Switch` / `SwitchRow` com rótulo explícito,
  foco visível (`focus-ring`) e `disabled` real.

## Fora de escopo

- Atribuição retroativa a membros que já estavam no servidor.
- Cargos condicionais por convite ou atraso temporal após a entrada.
- Atrasar a entrega até o aceite das regras (o `rules_gate` já bloqueia ações).

## Verificação de ponta a ponta

1. `node scripts/check-migrations.mjs` verde.
2. `go build ./...`, `go vet ./...` e testes unitários/DB de `permission`,
   `role`, `server`, `apidoc`, `mcp` e `boasvindas` verdes.
3. Testes Vitest (desktop) e Jest (mobile) cobrindo `roleAutoAssign`,
   `roleEdits`, `permissionSwitches`, `RoleDisplayTab`, `PermissionSwitches`,
   `RoleEditor`, `RoleEditorScreen` e `auditDetails`.
4. `node scripts/ajuda-docs.mjs` e `node --test scripts/ajuda-docs.test.mjs`.
5. `node scripts/affected-tests.mjs pr --base upstream/develop` verde, com
   CRAP ≤ 15 em toda função tocada e `role/service.go` ≤ 400 linhas.
