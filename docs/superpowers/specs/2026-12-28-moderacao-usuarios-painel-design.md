# Moderação de Usuários no Painel do Time (Entrega 1)

- **Status:** proposta (aguardando revisão e aprovação dos textos de UI)
- **Data:** 2026-12-28
- **Área:** `backend/internal/admin`, `backend/internal/user`, `backend/cmd/wire_admin.go`, `frontend/src/renderer/src/features/admin`
- **Referências:** [ADR 0097 — Painel do time em `/admin`](../../adr/0097-painel-do-time-em-admin.md), [ADR 0109 — Reset de senha pelo painel](../../adr/0109-reset-de-senha-pelo-painel-com-senha-provisoria-fixa.md), [ADR 0118 — Frase do "digitando"](../../adr/0118-icone-do-app-e-digitando-personalizado.md), [ADR 0132 — Aviso e punição pela denúncia](../../adr/0132-aviso-e-punicao-pela-denuncia.md)

## Objetivo

Ampliar as ações disponíveis na aba **Usuários** (`/admin/usuarios`) do Painel do time para que qualquer pessoa do time tech (`TECH_TEAM_USER_IDS`) consiga moderar e corrigir dados de contas diretamente pelo painel, sem precisar de SQL na VPS nem de uma denúncia aberta:

1. **Alterar nome de usuário (`@username`)**, ignorando o prazo de 7 dias (`UsernameCooldown`), mas mantendo todas as regras de formato, nomes reservados e unicidade;
2. **Alterar nome de exibição (`display_name`)**, seguindo as regras de validação de nome do perfil;
3. **Alterar e-mail da conta**, escolhendo na hora se o novo endereço já entra como confirmado ou pendente (com envio de link de verificação), e opcionalmente encerrando todas as sessões ativas da conta;
4. **Limpar itens do perfil** (avatar, banner, bio, nota e frase do "digitando") em uma única ação selecionável, exibindo o estado atual desses itens no detalhe para facilitar a conferência antes de limpar.

Todas as ações continuam passando pelo domínio dono da regra e gravando trilha imutável em `admin_audit_log`.

## Decisões (com o porquê)

1. **Autorização única (`TECH_TEAM_USER_IDS`)**
   - Mantém `admin.RequireTeam` ([team.go](../../../backend/internal/admin/team.go)) sem criar níveis extras de permissão dentro do time.
   - As travas existentes de [guard.go](../../../backend/internal/admin/guard.go) continuam valendo: nenhuma ação nova funciona sobre conta de bot (nem bots da comunidade, que seguem só com suspender/reativar) nem sobre conta removida ("Usuário removido").

2. **Alterar `@username` (`PATCH /api/admin/usuarios/:id/username`)**
   - Novo método `AccountService.ForceChangeUsername(ctx, userID, raw)` em `backend/internal/user/account.go`: reaproveita `NormalizeUsername`, `UsernameTakenByOther`, `uniqueAs` e `PublishUserUpdate`, mas chama um `SetUsernameAdmin` no repositório **sem** a cláusula de cooldown de 7 dias e **sem** alterar `username_changed_at` (assim o usuário não fica travado por causa de uma correção feita pelo suporte/moderação).
   - Se o `@` novo for idêntico ao atual, devolve `ActionResult{Changed: false}` e não grava auditoria.
   - Auditoria: `usuario.alterar_username`, detalhe `{ "antes": "@antigo", "depois": "@novo", "motivo"?: ... }` (mais `alvo_do_time: true` se aplicável).

3. **Alterar nome de exibição (`PATCH /api/admin/usuarios/:id/nome`)**
   - Novo método `ProfileService.SetDisplayName(ctx, userID, raw)` em `backend/internal/user/profile_service.go`: valida com `NormalizeName(raw, MaxDisplayName)` (1 a 32 caracteres, sem caracteres invisíveis ou de controle), grava `display_name` no banco e publica `PublishUserUpdate` em tempo real.
   - Se o nome for idêntico ao atual, devolve `ActionResult{Changed: false}` e não grava auditoria.
   - Auditoria: `usuario.alterar_nome`, detalhe `{ "antes": "...", "depois": "...", "motivo"?: ... }`.

4. **Alterar e-mail (`PATCH /api/admin/usuarios/:id/email`)**
   - Corpo: `{ "email": string, "verificado": boolean, "encerrar_sessoes": boolean, "motivo"?: string }`.
   - **Trava de segurança (`noTeam: true`, `destructive: true`):** não pode ser executada na própria conta (`ErrSelf` — para a própria conta usa-se Configurações → Minha conta com senha atual) nem em outra conta do time (`ErrTeamTarget` — evita que trocar o e-mail de alguém do time permita tomar a conta pelo fluxo de "esqueci a senha", mesma lógica do `ResetPassword` no ADR 0109).
   - Novo método `AccountService.ForceChangeEmail(ctx, userID, raw, verified)` em `backend/internal/user/account.go`: valida com `NormalizeEmail`, confere `EmailTakenByOther`, grava o e-mail e define `email_verified_at`:
     - se `verificado == true`: grava `email_verified_at = NOW()` e **não** envia e-mail de confirmação;
     - se `verificado == false`: se mudou o endereço (ignorando caixa), grava `email_verified_at = NULL` e dispara `SendNewAddressVerification` (quando o mailer está configurado; falha no envio vai só para o log, sem desfazer a troca, igual a `auth/account_handler.go`); se mudou apenas a caixa do mesmo endereço, mantém o estado de confirmação atual.
   - Se `encerrar_sessoes == true`: chama `auth.Service.RevokeAllSessions(ctx, targetID)` logo após a troca de e-mail.
   - Auditoria: `usuario.alterar_email`, detalhe com e-mails **mascarados** (`antes_mascarado`, `depois_mascarado`, ex.: `m***@dominio.com`) para evitar PII em texto puro no log de auditoria, além de `verificado`, `sessoes_encerradas` e `motivo?`.

5. **Limpar itens do perfil (`POST /api/admin/usuarios/:id/limpar-perfil`)**
   - Corpo: `{ "itens": string[], "motivo"?: string }`, aceitando subconjunto não vazio de `["avatar", "banner", "bio", "nota", "digitando"]`.
   - Reaproveita diretamente `user.ProfileHandler.CleanProfile` (avatar, banner, bio, nota — já apaga mídia órfã e publica `PublishUserUpdate`) e `typingstyle.Service.ClearPhrase` (frase do "digitando").
   - A rota existente `POST /api/admin/usuarios/:id/limpar-digitando` continua mantida para compatibilidade retroativa.
   - **Trava:** `destructive: true` (não limpa o próprio perfil pelo painel); permitida sobre outra pessoa do time (registrando `alvo_do_time: true`).
   - Auditoria: `usuario.limpar_perfil`, detalhe `{ "itens": [...], "motivo"?: ... }`.
   - **Leitura no detalhe (`UserDetail`):** adiciona um sub-objeto `profile` com o resumo do que está preenchido (`has_avatar`, `has_banner`, `bio`, `status_text`, `typing_phrase`) para o moderador conferir na tela quais itens existem e o modal já pré-desabilitar/indicar o que já está vazio.

6. **Motivo opcional padronizado**
   - Todas as 4 ações novas aceitam `motivo` opcional (até `maxReasonLen = 200` caracteres, mesmo limite da suspensão), guardado apenas em `admin_audit_log`.

## Arquitetura

- **Sem ADR novo e sem migration:** todas as tabelas e colunas já existem (`users`, `user_typing_styles`, `admin_audit_log`). Nenhuma dependência nova.
- **Anti-god files e CRAP ≤ 15:** cada responsabilidade nova fica em arquivo próprio tanto no backend quanto no frontend (sem inchar `actions.go`, `handler_users.go`, `UserActions.tsx` ou `userActions.ts`).

### Backend (`backend/internal/user/`, `backend/internal/admin/`, `backend/cmd/wire_admin.go`)

| Arquivo | Papel |
|---|---|
| `backend/internal/user/account_repository.go` | Adiciona `SetUsernameAdmin(ctx, id, username)` (sem checagem de `cutoff` nem mudança em `username_changed_at`) e `SetEmailVerified(ctx, id, email, verified)` |
| `backend/internal/user/account.go` | Adiciona `ForceChangeUsername(ctx, userID, raw)` e `ForceChangeEmail(ctx, userID, raw, verified)` com o retorno indicando se mudou e se precisa enviar verificação |
| `backend/internal/user/profile_service.go` + `profile_repository.go` | Adiciona `SetDisplayName(ctx, userID, raw)` e `UpdateDisplayName(ctx, id, name)` publicando `PublishUserUpdate` |
| `backend/internal/admin/model.go` | Adiciona `ProfileSummary` (`has_avatar`, `has_banner`, `bio`, `status_text`, `typing_phrase`) em `UserDetail` e erros de conflito/validação específicos (`ErrConflict` / `ErrValidation` mantendo mensagens do domínio `user`) |
| `backend/internal/admin/audit_model.go` | Adiciona constantes `ActionChangeUsername`, `ActionChangeDisplayName`, `ActionChangeEmail`, `ActionCleanProfile` |
| `backend/internal/admin/users_repository.go` | Completa `Account` com `banner_url`, `bio`, `status_text` e lê `typing_phrase` para popular `UserDetail.Profile` |
| `backend/internal/admin/user_edits.go` (novo) | `ChangeUsername`, `ChangeDisplayName`, `ChangeEmail`, `CleanProfile`, helper de máscara de e-mail (`maskEmail`) e interfaces pequenas (`AccountEditor`, `DisplayNameEditor`, `ProfileCleaner`, `EmailVerifier`) |
| `backend/internal/admin/handler_user_edits.go` (novo) | Handlers HTTP das 4 rotas novas + tradução de `400` / `409` para erros de validação e conflito do domínio `user` |
| `backend/internal/admin/routes.go` | Registra `PATCH /usuarios/:id/username`, `PATCH /usuarios/:id/nome`, `PATCH /usuarios/:id/email` e `POST /usuarios/:id/limpar-perfil` |
| `backend/cmd/wire_admin.go` | Liga `AccountService`, `ProfileService`, `ProfileHandler` (para `CleanProfile`), `typingService` e `auth.emails` (se configurado) em `admin.ActionOwners` |

**Contrato REST (`/api/admin/usuarios/:id/...`):**

- `PATCH /api/admin/usuarios/:id/username` → `{ username, motivo? }` → `200 OK` `{ changed }` (`400` inválido/reservado, `409` já em uso)
- `PATCH /api/admin/usuarios/:id/nome` → `{ display_name, motivo? }` → `200 OK` `{ changed }` (`400` inválido)
- `PATCH /api/admin/usuarios/:id/email` → `{ email, verificado, encerrar_sessoes, motivo? }` → `200 OK` `{ changed }` (`400` inválido, `403` própria conta ou conta do time, `409` já em uso)
- `POST /api/admin/usuarios/:id/limpar-perfil` → `{ itens, motivo? }` → `200 OK` `{ changed }` (`400` lista vazia/inválida, `403` própria conta/bot)

### Frontend (`frontend/src/renderer/src/features/admin/`)

| Arquivo | Papel |
|---|---|
| `features/admin/api/admin.ts` | Estende `UserDetail` com `profile` e adiciona funções `adminChangeUsername`, `adminChangeDisplayName`, `adminChangeEmail`, `adminCleanProfile` |
| `features/admin/lib/userModeration.ts` (novo) + `.test.ts` | Regras puras de visibilidade das 4 ações, validação local (limites, trim), opções de limpeza de perfil e atualização otimista da linha (`UserRow`) na busca |
| `features/admin/hooks/useUserEdit.ts` (novo) | Hook para executar as 4 ações de edição/limpeza com estado `pending`, toast de sucesso/erro e recarga do detalhe |
| `features/admin/components/users/EditIdentityModal.tsx` (novo) | Modal enxuto para alterar `@username` ou nome de exibição (com valor atual pré-preenchido e motivo opcional) |
| `features/admin/components/users/EditEmailModal.tsx` (novo) | Modal para alterar e-mail com checkboxes "Marcar e-mail como verificado" (marcado por padrão) e "Encerrar todas as sessões", além de motivo opcional |
| `features/admin/components/users/CleanProfileModal.tsx` (novo) | Modal com checkboxes para Avatar, Banner, Bio, Nota e Frase do "digitando", mostrando prévia curta do que está preenchido e desabilitando o que já está vazio |
| `features/admin/components/users/UserDetailView.tsx` | Exibe linha discreta de "Perfil" (bio, nota e frase do "digitando" quando preenchidos) |
| `features/admin/components/users/UserActions.tsx` | Organiza os botões existentes + os 4 novos botões de edição/limpeza, abrindo os modais dedicados |
| `features/admin/lib/auditLabels.ts` + `.test.ts` | Adiciona rótulos de `usuario.alterar_username`, `usuario.alterar_nome`, `usuario.alterar_email`, `usuario.limpar_perfil` e formatação de detalhes (`antes → depois`, `itens`) em `auditDetailParts` |

**Design system:** componentes de `shared/ui` (`Modal`, `Button`, `Input`, `SectionHeader`, `Checkbox`/inputs estilizados com `focus-ring`), ícones SVG de `shared/ui/icons` quando necessário, tokens semânticos de `main.css`. Sem emojis nem caracteres decorativos.

## Comportamento responsivo (360 / 768 / 1280 px)

- **360 px:** detalhe ocupa a largura inteira (já gerenciado pelo `MasterDetail`); botões de ação quebram em múltiplas linhas (`flex-wrap gap-2`) com altura mínima ≥ 40 px; campos e checkboxes dos modais empilham em coluna única sem overflow horizontal; prévia de bio/nota usa `break-words`.
- **768 px (`md:`):** mesma lista de botões em linha com `flex-wrap`; modais centralizados com largura confortável (`max-w-md`).
- **1280 px (`xl:`):** layout mestre-detalhe lado a lado herdado de `UsersTab`; linhas de detalhe alinhadas à direita sem estourar largura.

## Textos de UI (para aprovação humana)

- **Botões na seção `Ações` do detalhe do usuário:**
  - `Alterar @`
  - `Alterar nome`
  - `Alterar e-mail`
  - `Limpar perfil`
- **Modal `Alterar @`:**
  - Título: `Alterar nome de usuário`
  - Descrição: `A troca vale na hora e não conta no prazo de 7 dias da conta.`
  - Campos: `Novo nome de usuário`, `Motivo (opcional)`
  - Botões: `Cancelar`, `Salvar @`
  - Toast: `Nome de usuário atualizado.`
- **Modal `Alterar nome`:**
  - Título: `Alterar nome de exibição`
  - Descrição: `O novo nome aparece na hora no chat, nos servidores e no cartão de perfil.`
  - Campos: `Novo nome de exibição`, `Motivo (opcional)`
  - Botões: `Cancelar`, `Salvar nome`
  - Toast: `Nome de exibição atualizado.`
- **Modal `Alterar e-mail`:**
  - Título: `Alterar e-mail da conta`
  - Descrição: `Se não marcar como verificado, a conta recebe um link de confirmação no novo endereço.`
  - Campos: `Novo e-mail`, checkbox `Marcar e-mail como verificado` (marcado por padrão), checkbox `Encerrar todas as sessões da conta`, `Motivo (opcional)`
  - Botões: `Cancelar`, `Salvar e-mail`
  - Toast: `E-mail atualizado.`
- **Modal `Limpar perfil`:**
  - Título: `Limpar itens do perfil`
  - Descrição: `Escolha o que remover do perfil global desta conta.`
  - Opções: `Avatar`, `Banner`, `Bio`, `Nota`, `Frase do "digitando"` (itens vazios aparecem com indicação `Já está vazio`)
  - Campo: `Motivo (opcional)`
  - Botões: `Cancelar`, `Limpar selecionados`
  - Toast: `Perfil limpo.`
  - Estado vazio (quando tudo já está limpo): botão `Limpar perfil` desabilitado ou modal informa `Nenhum item preenchido para limpar.`
- **Aviso de erro do backend (conta do time ao tentar trocar e-mail):**
  - `não dá para alterar o e-mail de uma conta do time pelo painel`
- **Rótulos na Auditoria (`auditLabels.ts`):**
  - `usuario.alterar_username`: `alterou o @`
  - `usuario.alterar_nome`: `alterou o nome de exibição`
  - `usuario.alterar_email`: `alterou o e-mail`
  - `usuario.limpar_perfil`: `limpou itens do perfil`

## Fora de escopo

- Alterar senha para uma senha digitada manualmente (mantém o reset para senha provisória do ADR 0109).
- Limpar perfis específicos de cada servidor (member profiles) fora do fluxo de denúncia.
- Suspender com prazo (1/7/30 dias) ou banir conta diretamente sem denúncia.
- Painel administrativo no app Android (`mobile/`).
- Alterar permissões do time (mantém lista única `TECH_TEAM_USER_IDS`).

## Verificação de ponta a ponta

1. **Testes automatizados e catracas:**
   - `go test ./internal/user/... ./internal/admin/...`
   - `go test ./cmd -run TestDBTabelaDaAPI`
   - `npx vitest run src/renderer/src/features/admin` (em `frontend/`)
   - `node scripts/affected-tests.mjs pr` (afetados, `go vet`, `typecheck`, `check-structure.mjs`, `check-design.mjs` e `crap.mjs` ≤ 15 em toda função tocada)
2. **Fluxo funcional manual (`/admin/usuarios` em `yarn dev:web`):**
   - Alterar `@username` de uma conta que acabou de trocar o próprio `@` → troca na hora ignorando o cooldown de 7 dias, atualiza em tempo real via WebSocket e grava `usuario.alterar_username` na Auditoria.
   - Tentar trocar para um `@` reservado (`everyone`) ou já existente → recebe `400` / `409` com erro claro no modal.
   - Alterar nome de exibição → atualiza na lista da busca, no detalhe e no chat em tempo real; grava `usuario.alterar_nome`.
   - Alterar e-mail com "Marcar como verificado" ligado e desligado, e com "Encerrar sessões" marcado → verifica atualização no detalhe, queda de sessão quando marcado e mascaramento do e-mail na Auditoria; confirmar que em conta do time o botão não aparece e o backend devolve `403`.
   - Limpar avatar, bio e frase do "digitando" → itens somem do perfil da conta e a Auditoria registra `usuario.limpar_perfil` com a lista de itens.
   - Conferir responsividade em **360 px**, **768 px** e **1280 px**.
