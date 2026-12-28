# Moderação de Servidores no Painel do Time (Entrega 2)

- **Status:** proposta (aguardando revisão e aprovação do ADR 0154 e dos textos de UI)
- **Data:** 2026-12-28
- **Área:** `backend/migrations`, `backend/internal/permission`, `backend/internal/server`, `backend/internal/serverprofile`, `backend/internal/invitelink`, `backend/internal/admin`, `backend/cmd/wire_admin.go`, `frontend/src/renderer/src/features/admin`, `frontend/src/renderer/src/features/servers`
- **Referências:** [ADR 0154 — Suspensão de servidor no painel (proposto)](../../adr/0154-suspensao-de-servidor-no-painel.md), [ADR 0097 — Painel do time em `/admin`](../../adr/0097-painel-do-time-em-admin.md), [ADR 0050 — Customização do servidor](../../adr/0050-customizacao-do-servidor.md), [ADR 0114 — Link próprio e convites com validade](../../adr/0114-link-proprio-e-convites-com-validade.md), [ADR 0144 — Servidor oficial](../../adr/0144-servidor-oficial.md)

## Objetivo

Transformar a aba **Servidores** (`/admin/servidores`) — hoje 100% somente leitura — em uma tela de moderação completa para o time tech (`TECH_TEAM_USER_IDS`), além de introduzir a **suspensão reversível de servidor** com motivo visível para todos os membros no app:

1. **Suspender e reativar servidor (reversível):** bloqueia totalmente o acesso e uso do servidor (chat, canais, voz, configurações, convites e entrada), mantendo-o visível na barra lateral dos membros para que todos vejam que está suspenso e leiam o motivo informado pelo time;
2. **Apagar servidor permanentemente:** opção separada e irreversível com confirmação forte (digitar o nome exato do servidor);
3. **Renomear servidor**;
4. **Limpar visual e perfil do servidor:** remover ícone e limpar descrição, banner, faixa ou tag impróprios;
5. **Transferir posse** do servidor para outro membro humano;
6. **Revogar link de convite e cancelar convites pendentes** (código fixo, links com validade, link próprio e convites diretos pendentes).

## Decisões (com o porquê)

1. **Proteção do servidor oficial ([ADR 0144](../../adr/0144-servidor-oficial.md))**
   - O servidor marcado com `servers.official = true` **nunca** pode ser suspenso, apagado nem ter a posse transferida pelo painel (`ErrOfficialServer`, HTTP `403`). As ações de renomear, limpar itens e revogar convites continuam disponíveis caso precisem de manutenção, mas na UI o detalhe exibe o selo `Oficial` e oculta as ações bloqueadas.

2. **Suspender e reativar servidor (ver [ADR 0154](../../adr/0154-suspensao-de-servidor-no-painel.md))**
   - **Migration `000317_server_suspension`:** adiciona `suspended_at TIMESTAMPTZ` e `suspended_reason TEXT NOT NULL DEFAULT ''` em `servers`, com índice parcial `idx_servers_suspended_at` (`WHERE suspended_at IS NOT NULL`).
   - **Motivo obrigatório na suspensão:** de 1 a 200 caracteres (trim), exibido para todos os membros no app quando clicam no servidor.
   - **Bloqueio centralizado no `permission.Snapshot`:** `LoadSnapshot` lê `suspended_at IS NOT NULL`. Quando `snap.Suspended` é `true`:
     - `snap.IsMember(userID)` retorna `false` (impede entrada em salas WebSocket e faz `hub.RevalidateServer` remover todos os clientes de `server:<id>` e `channel:<id>`);
     - `ServerPerms`, `ChannelPerms`, `Require` e `RequireChannel` retornam `ErrServerSuspended` (embrulha `ErrMissingPermission`; `permission.HTTPError` devolve `403 Forbidden`, `code: "server_suspended"`, `"Este servidor foi suspenso pela equipe da Salinha."`).
   - **Ordem em tempo real:**
     - *Suspender:* grava no Postgres → publica `server:update` na sala `server:<id>` (clientes abertos exibem a tela de suspensão na hora e saem de eventual call daquele servidor) → `perms.InvalidateServer(id)` → `hub.RevalidateServer(id)`.
     - *Reativar:* limpa `suspended_at` / `suspended_reason` → `perms.InvalidateServer(id)` → envia `server:update` para cada membro online via sala `user:<uid>` (já que não estão em `server:<id>`), permitindo que o app recarregue o servidor imediatamente.
   - **Bloqueio de entrada e descoberta:** `server.Service.canEnter` recusa com `ErrServerSuspended`; `InvitePreview`, `serverprofile.Card` e `JoinByCode` recusam servidores suspensos.
   - **Leitura mínima no app:** `GET /servers` inclui `suspended_at` e `suspended_reason`; `GET /servers/:id` (para membros em `server_members`) devolve `{ server, members: [], roles: [] }` sem ler cargos nem canais quando `server.SuspendedAt != nil`.
   - **Experiência no desktop/web (`frontend/`):**
     - Na barra lateral, o servidor suspenso permanece listado com indicador visual discreto (ícone SVG de bloqueio/alerta e etiqueta acessível).
     - Ao clicar nele, `ServerView` renderiza `SuspendedServerView` (sem carregar canais, mensagens, membros, tema do servidor nem abrir modais de convite/configurações), mostrando nome do servidor, explicação clara e o motivo informado pelo time. Membros comuns veem o botão `Sair do servidor` (o dono não, pois não pode abandonar a posse sem transferir); a rota `POST /servers/:id/leave` continua funcionando para membros comuns de servidor suspenso (usa `server_members`, não `permission`).
     - Se o usuário estiver numa call daquele servidor ao receber `server:update` com `suspended_at`, o cliente encerra a conexão com a call automaticamente.

3. **Apagar servidor permanentemente (`DELETE /api/admin/servidores/:id`)**
   - Corpo obrigatório: `{ "confirmacao": string, "motivo"?: string }`.
   - O backend valida `strings.TrimSpace(confirmacao) == strings.TrimSpace(srv.Name)` (recusa com `400` se não bater) e bloqueia o servidor oficial (`403`).
   - Chama `server.Service.Delete(ctx, id)` (que remove em cascata, invalida permissões e publica `server:delete`).
   - Auditoria: `servidor.apagar`, detalhe `{ "nome": srv.Name, "motivo"?: ... }`.

4. **Renomear servidor (`PATCH /api/admin/servidores/:id/nome`)**
   - Corpo: `{ "nome": string, "motivo"?: string }`.
   - Valida com `user.NormalizeName(nome, 100)` (1 a 100 caracteres, sem caracteres invisíveis ou de controle).
   - Chama `server.Service.Update(ctx, id, nome, nil)` (mantém o ícone atual e publica `server:update`).
   - Se o nome não mudou, retorna `ActionResult{Changed: false}`.
   - Auditoria: `servidor.renomear`, detalhe `{ "antes": ..., "depois": ..., "motivo"?: ... }`.

5. **Limpar visual e perfil do servidor (`POST /api/admin/servidores/:id/limpar`)**
   - Corpo: `{ "itens": string[], "motivo"?: string }`, subconjunto não vazio de `["icone", "descricao", "banner", "faixa", "tag"]`.
   - `icone`: chama `server.Service.SetIcon(ctx, id, nil)` e apaga o arquivo antigo (`RemoveMediaURL`).
   - `descricao`, `banner`, `faixa`, `tag`: chama novo método `serverprofile.Service.AdminClean(ctx, serverID, items)` que aplica o reset em uma única transação e publica `PublishServerProfile` (e `PublishServerTag` se `tag` foi limpa), sem precisar de permissão de membro do servidor.
   - Auditoria: `servidor.limpar`, detalhe `{ "itens": [...], "motivo"?: ... }`.

6. **Transferir posse (`POST /api/admin/servidores/:id/transferir-posse`)**
   - Corpo: `{ "novo_dono_id": string, "motivo"?: string }`.
   - Reaproveita `server.OwnershipService.Transfer(ctx, serverID, currentOwnerID, novoDonoID)` (já exige que o destino seja outro membro humano do servidor e publica `server:update`). Bloqueado para o servidor oficial.
   - Auditoria: `servidor.transferir_posse`, detalhe `{ "de": ownerUsername, "para": newOwnerUsername, "motivo"?: ... }`.

7. **Revogar links e convites pendentes (`POST /api/admin/servidores/:id/revogar-convites`)**
   - Corpo: `{ "motivo"?: string }`.
   - Em uma única ação:
     1. Limpa `servers.invite_code = NULL` (se houver);
     2. Apaga todos os links temporários em `server_invite_links` e limpa o link próprio (`servers.invite_name = NULL`) via novo método `invitelink.Service.RevokeAll(ctx, serverID)`;
     3. Esquece o cache de previews (`server.Service.ForgetInvitePreviews(serverID)`);
     4. Marca como `declined` (ou apaga/cancela via `CancelPendingInvites`) todos os `server_invites` com `status = 'pending'`.
   - Se não havia nenhum código, link próprio, link temporário nem convite pendente, retorna `ActionResult{Changed: false}`.
   - Auditoria: `servidor.revogar_convites`, detalhe `{ "codigo_limpo": bool, "links_revogados": int, "convites_cancelados": int, "motivo"?: ... }`.

## Arquitetura

- **ADR novo:** [ADR 0154 — Suspensão de servidor no painel](../../adr/0154-suspensao-de-servidor-no-painel.md) (status `proposto`).
- **Migration nova:** `backend/migrations/000317_server_suspension.up.sql` e `.down.sql`.
- **Sem dependência nova**, sem campos novos em `serverStore` (apenas campos opcionais no tipo de API `Server`), sem novos métodos em `call/service.go`.

### Backend

| Arquivo | Papel |
|---|---|
| `backend/migrations/000317_server_suspension.{up,down}.sql` (novo) | Adiciona `suspended_at`, `suspended_reason` e índice parcial em `servers` |
| `backend/internal/permission/perms.go` + `snapshot.go` + `repository.go` + `service.go` | Adiciona `ErrServerSuspended` (embrulha `ErrMissingPermission`, `code: "server_suspended"` em `HTTPError`), `Snapshot.Suspended` lido em `LoadSnapshot`, retorno `false` em `IsMember` quando suspenso e bloqueio em `ServerPerms`/`ChannelPerms`/`Require`/`RequireChannel` |
| `backend/internal/server/model.go` + `repository.go` | Expõe `SuspendedAt *time.Time` e `SuspendedReason string` em `Server` (lidos em `FindByID` e `ListByUserID`) |
| `backend/internal/server/suspension.go` (novo) | `Suspend(ctx, serverID, reason)` e `Reactivate(ctx, serverID)` respeitando a ordem banco → eventos/invalidação → `RevalidateServer`, bloqueando `official = true` |
| `backend/internal/server/admit.go` + `invite_repository.go` + `handler.go` | Recusa entrada/preview/convite em servidor suspenso; `respondDetails` devolve `{ server, members: [], roles: [] }` quando `server.SuspendedAt != nil` |
| `backend/internal/server/invites_revoke.go` (novo) | `ClearInviteCode` e `CancelPendingInvites` no repositório/serviço |
| `backend/internal/invitelink/revoke.go` (novo) | `RevokeAll(ctx, serverID)` apagando links temporários e limpando o nome próprio do servidor |
| `backend/internal/serverprofile/clean.go` (novo) | `AdminClean(ctx, serverID, items)` limpando descrição, banner, faixa e/ou tag + bloqueio em `Card` se servidor estiver suspenso |
| `backend/internal/platform/websocket/hub.go` (ou arquivo dedicado `server_events.go`) | Helper para enviar `server:update` aos membros via `user:<uid>` na reativação do servidor |
| `backend/internal/admin/model.go` + `audit_model.go` | Adiciona `SuspendedAt`, `SuspendedReason`, `Official`, `ActiveInviteLinks`, `ProfileSummary` em `ServerRow`/`ServerDetail`; constantes `ActionServerSuspend`, `ActionServerReactivate`, `ActionServerDelete`, `ActionServerRename`, `ActionServerClean`, `ActionServerTransfer`, `ActionServerRevokeInvites`; `ErrOfficialServer` |
| `backend/internal/admin/servers_repository.go` | Passa a ler `suspended_at`, `suspended_reason`, `official`, `is_bot` dos membros (para filtrar candidatos humanos à posse), resumo de `server_profiles` e contagem de links ativos; adiciona método `ServerTarget(ctx, id)` |
| `backend/internal/admin/server_actions.go` (novo) | `ServerActions` com travas (oficial/suspenso/validação), delegação aos donos e gravação em `admin_audit_log` (`target_type = "servidor"`) |
| `backend/internal/admin/handler_servers.go` (novo) | Handlers HTTP das 7 ações de servidor |
| `backend/internal/admin/routes.go` + `backend/cmd/wire_admin.go` | Registra as 7 rotas em `/api/admin/servidores/:id/...` e liga os donos no `wireAdmin` |

**Contrato REST (`/api/admin/servidores/:id/...`):**

- `POST /api/admin/servidores/:id/suspender` → `{ motivo }` → `200 OK` `{ changed }` (`400` motivo vazio/longo, `403` servidor oficial)
- `POST /api/admin/servidores/:id/reativar` → `{}` → `200 OK` `{ changed }`
- `DELETE /api/admin/servidores/:id` → `{ confirmacao, motivo? }` → `200 OK` `{ changed }` (`400` confirmação não confere, `403` servidor oficial)
- `PATCH /api/admin/servidores/:id/nome` → `{ nome, motivo? }` → `200 OK` `{ changed }` (`400` nome inválido)
- `POST /api/admin/servidores/:id/limpar` → `{ itens, motivo? }` → `200 OK` `{ changed }` (`400` lista vazia/inválida)
- `POST /api/admin/servidores/:id/transferir-posse` → `{ novo_dono_id, motivo? }` → `200 OK` `{ changed }` (`400` membro inválido/bot, `403` servidor oficial)
- `POST /api/admin/servidores/:id/revogar-convites` → `{ motivo? }` → `200 OK` `{ changed }`

### Frontend (`frontend/src/renderer/src/features/admin/` e `features/servers/`)

| Arquivo | Papel |
|---|---|
| `features/servers/api/servers.ts` | Adiciona `suspended_at?: string \| null` e `suspended_reason?: string` em `Server` |
| `features/servers/components/SuspendedServerView.tsx` (novo) + `.test.tsx` | Tela exibida ao clicar em um servidor suspenso: ícone, título, motivo informado pelo time e botão `Sair do servidor` (para quem não é o dono) |
| `features/servers/pages/ServerView.tsx` | Quando `currentServer.suspended_at` está preenchido, renderiza `SuspendedServerView` (sem carregar canais/mensagens/tema nem abrir modais do servidor) |
| `features/servers/store/serverViewLoad.ts` | Evita buscar canais/mensagens quando o servidor selecionado já está marcado como suspenso; ao reativar (`server:update` limpando `suspended_at`), recarrega o servidor aberto |
| `features/servers/components/ServerRailItem.tsx` (ou componente da barra lateral) | Indicador visual discreto (ícone SVG de `shared/ui/icons`) nos servidores com `suspended_at` |
| `features/call/hooks/` (ponto que escuta `server:update` / `server:delete`) | Sai da chamada ativa no cliente se o servidor da chamada acabou de ser suspenso |
| `features/admin/api/admin.ts` | Estende `ServerRow`/`ServerDetail` e adiciona chamadas REST das 7 ações de servidor |
| `features/admin/lib/serverActions.ts` (novo) + `.test.ts` | Regras puras de visibilidade, textos, validação da confirmação de exclusão e atualização da linha (`ServerRow`) na busca |
| `features/admin/hooks/useServerAction.ts` (novo) | Hook para executar ações no servidor com `pending`, toast e recarga/fechamento do detalhe (quando apagado) |
| `features/admin/components/servers/ServerActions.tsx` (novo) + `.test.tsx` | Seção `Ações` no detalhe do servidor com os botões e controle dos modais |
| `features/admin/components/servers/SuspendServerModal.tsx` (novo) | Modal de suspensão (motivo obrigatório) e confirmação de reativação |
| `features/admin/components/servers/DeleteServerModal.tsx` (novo) | Modal de exclusão definitiva exigindo digitar o nome exato do servidor |
| `features/admin/components/servers/RenameServerModal.tsx` (novo) | Modal para renomear o servidor |
| `features/admin/components/servers/CleanServerModal.tsx` (novo) | Modal com checkboxes para Ícone, Descrição, Banner, Faixa e Tag |
| `features/admin/components/servers/TransferOwnerModal.tsx` (novo) | Modal para escolher o novo dono entre os membros humanos do servidor |
| `features/admin/components/servers/ServerDetailView.tsx` + `ServerDetailPanel.tsx` + `ServerList.tsx` + `ServersTab.tsx` | Mostra selo `Suspenso`/`Oficial`, motivo da suspensão, links ativos, conecta `ServerActions` e atualiza/remove a linha da busca após cada ação |
| `features/admin/lib/auditLabels.ts` + `.test.ts` | Adiciona rótulos das 7 ações `servidor.*` |

**Design system:** exclusivamente ícones SVG de `shared/ui/icons`, `Button`, `Modal`, `Input`, `SectionHeader`, tokens de `main.css` e `focus-ring`.

## Comportamento responsivo (360 / 768 / 1280 px)

- **Painel (`/admin/servidores`):**
  - **360 px:** detalhe em tela cheia via `MasterDetail`; botões de ação em `flex-wrap gap-2` com alvo mínimo ≥ 40 px; modais com campos em coluna única; seletor de novo dono com rolagem vertical e busca/lista legível sem overflow horizontal.
  - **768 px (`md:`):** modais centralizados (`max-w-md`); ações quebrando naturalmente.
  - **1280 px (`xl:`):** mestre-detalhe lado a lado herdado de `ServersTab`.
- **Tela `SuspendedServerView` (membros):**
  - **360 px:** cartão centralizado com padding confortável (`p-4`), texto com `break-words`, motivo em destaque com contraste pelos tokens do tema e botão `Sair do servidor` em largura cheia (`w-full sm:w-auto`).
  - **768 px / 1280 px:** cartão centralizado com largura máxima `max-w-md` dentro da área principal, mantendo a barra lateral de servidores navegável para trocar de servidor ou abrir DMs.

## Textos de UI (para aprovação humana)

### Para os membros (tela de servidor suspenso)

- **Título:** `Este servidor foi suspenso`
- **Subtítulo:** `O acesso a este servidor foi bloqueado pela equipe da Salinha.`
- **Rótulo do motivo:** `Motivo`
- **Nota:** `Se o servidor for reativado pela equipe, os canais e as mensagens voltam ao normal.`
- **Botão (apenas para membros que não são o dono):** `Sair do servidor`
- **Tooltip / aria-label na barra lateral:** `<Nome do servidor> (suspenso)`
- **Erro da API (`403`, `server_suspended`):** `Este servidor foi suspenso pela equipe da Salinha.`

### Para o time (`/admin/servidores`)

- **Selos na lista e detalhe:** `Suspenso`, `Oficial`
- **Linhas novas no detalhe:** `Situação` (`Ativo` / `Suspenso em <data>`), `Motivo da suspensão`, `Links ativos`
- **Botões na seção `Ações`:**
  - `Suspender servidor` / `Reativar servidor`
  - `Renomear`
  - `Limpar perfil`
  - `Transferir posse`
  - `Revogar convites`
  - `Apagar servidor`
- **Modal `Suspender servidor`:**
  - Título: `Suspender servidor?`
  - Descrição: `Os membros deixam de acessar canais, chat e chamadas na hora, e veem o motivo abaixo ao abrir o servidor. Você pode reativar depois.`
  - Campo obrigatório: `Motivo (visível para os membros)`
  - Botões: `Cancelar`, `Suspender servidor`
  - Toast: `Servidor suspenso.`
- **Modal `Reativar servidor`:**
  - Título: `Reativar servidor?`
  - Descrição: `Os membros voltam a acessar canais, mensagens e chamadas normalmente.`
  - Botões: `Cancelar`, `Reativar servidor`
  - Toast: `Servidor reativado.`
- **Modal `Renomear`:**
  - Título: `Renomear servidor`
  - Campos: `Novo nome do servidor`, `Motivo (opcional)`
  - Botões: `Cancelar`, `Salvar nome`
  - Toast: `Nome do servidor atualizado.`
- **Modal `Limpar perfil`:**
  - Título: `Limpar itens do servidor`
  - Descrição: `Escolha o que remover do visual e do cartão deste servidor.`
  - Opções: `Ícone`, `Descrição`, `Banner`, `Faixa`, `Tag`
  - Campo: `Motivo (opcional)`
  - Botões: `Cancelar`, `Limpar selecionados`
  - Toast: `Itens do servidor limpos.`
- **Modal `Transferir posse`:**
  - Título: `Transferir posse do servidor`
  - Descrição: `O membro escolhido passa a ser o dono do servidor na hora.`
  - Campos: `Novo dono` (lista de membros humanos), `Motivo (opcional)`
  - Botões: `Cancelar`, `Transferir posse`
  - Toast: `Posse transferida.`
- **Modal `Revogar convites`:**
  - Título: `Revogar todos os convites?`
  - Descrição: `O link atual, os links com validade, o link próprio e os convites pendentes deixam de valer na hora.`
  - Campo: `Motivo (opcional)`
  - Botões: `Cancelar`, `Revogar convites`
  - Toast: `Convites revogados.`
- **Modal `Apagar servidor`:**
  - Título: `Apagar servidor permanentemente?`
  - Descrição: `Esta ação não tem volta. Canais, mensagens, cargos e arquivos do servidor serão apagados de vez.`
  - Campo obrigatório: `Digite o nome do servidor para confirmar`
  - Campo opcional: `Motivo (opcional)`
  - Botões: `Cancelar`, `Apagar de vez`
  - Toast: `Servidor apagado.`
- **Rótulos na Auditoria (`auditLabels.ts`):**
  - `servidor.suspender`: `suspendeu o servidor`
  - `servidor.reativar`: `reativou o servidor`
  - `servidor.apagar`: `apagou o servidor`
  - `servidor.renomear`: `renomeou o servidor`
  - `servidor.limpar`: `limpou itens do servidor`
  - `servidor.transferir_posse`: `transferiu a posse do servidor`
  - `servidor.revogar_convites`: `revogou os convites do servidor`

## Fora de escopo

- Tela dedicada de servidor suspenso no app Android (`mobile/` recebe o `403` claro da API; tela própria fica para PR de acompanhamento).
- Encerrar salas ativas direto na API do LiveKit pelo backend (o cliente conectado sai ao receber `server:update`; ver consequências no ADR 0154).
- Enviar DM ou e-mail automático ao dono ao suspender/apagar servidor pelo painel (pode ser somado depois).
- Suspensão com prazo automático para servidor (apenas suspensão manual até o time reativar).
- Painel administrativo no app Android.

## Verificação de ponta a ponta

1. **Testes automatizados e catracas:**
   - `go test ./internal/permission/... ./internal/server/... ./internal/serverprofile/... ./internal/invitelink/... ./internal/admin/...`
   - `go test ./cmd -run TestDBTabelaDaAPI`
   - `npx vitest run src/renderer/src/features/admin src/renderer/src/features/servers` (em `frontend/`)
   - `node scripts/affected-tests.mjs pr` (afetados, `go vet`, `typecheck`, `check-structure.mjs`, `check-design.mjs` e `crap.mjs` ≤ 15 em toda função tocada)
2. **Fluxo funcional manual (`yarn dev:web` com duas contas: time + membro):**
   - **Suspender servidor:** abrir o servidor com a conta membro → suspender pelo `/admin/servidores` com motivo → conta membro troca imediatamente para `SuspendedServerView` exibindo o motivo, sai de eventual call e qualquer tentativa direta de enviar mensagem/abrir canal/entrar por convite devolve `403` (`server_suspended`).
   - **Reativar servidor:** reativar no painel → conta membro recupera acesso sem precisar recarregar a página.
   - **Renomear e limpar:** renomear e remover ícone/descrição/banner/tag → reflete em tempo real e aparece na Auditoria.
   - **Transferir posse:** escolher outro membro humano → dono atualizado no detalhe e no servidor.
   - **Revogar convites:** link antigo, link próprio e convite direto pendente deixam de funcionar imediatamente.
   - **Apagar servidor:** testar confirmação errada (`400`), depois digitar nome exato → servidor some para os membros e da lista do painel, com registro na Auditoria.
   - **Servidor oficial:** confirmar que suspender, transferir posse e apagar ficam ocultos na UI e retornam `403` no backend.
   - Conferir responsividade em **360 px**, **768 px** e **1280 px** no painel e na `SuspendedServerView`.
