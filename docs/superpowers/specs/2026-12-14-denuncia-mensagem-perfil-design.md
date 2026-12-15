# Denúncia de mensagem e perfil de usuário (#792)

Proposta da comunidade (liz, 5x0): duas ferramentas de segurança para a Salinha — um botão de **denúncia nas mensagens** (com escolha entre enviar aos administradores do servidor ou diretamente aos administradores da Salinha) e um botão de **denúncia nos perfis** (para reportar avatares/banners explícitos ou gore, links suspeitos ou outras informações inapropriadas).

## Decisões

- **Alvos e validações:**
  - `message`: exige e-mail verificado (`requireVerified`) e permissão de leitura sobre a mensagem (`permission.ViewChannel` no canal do servidor, ou `conversation.IsMember` em DM/grupo). Bloqueia auto-denúncia, mensagens de sistema (`system_kind != nil`) e mensagens de bots (`bot.IsBot`). O backend deriva `reported_user_id`, `channel_id`/`conversation_id` e `server_id` diretamente da mensagem encontrada no banco (nunca confia no cliente).
  - `profile`: exige e-mail verificado e alvo existente e ativo (`active = true`), bloqueia auto-denúncia e bots (`bot.IsBot`). Funciona mesmo para usuários sem vínculo prévio (ex.: cartão de perfil aberto pelo rank global). Quando `server_id` é informado e tanto o denunciante quanto o denunciado são membros do servidor, o snapshot captura também os overrides de `memberprofile` e o apelido no servidor.

- **Destinos (`destination`):**
  - Mensagem em canal de servidor: o usuário escolhe entre **Administradores do servidor** (`server`, padrão) ou **Administração da Salinha** (`salinha`).
  - Mensagem em DM ou grupo: apenas **Administração da Salinha** (`salinha`); enviar `server` retorna `400 invalid_destination`.
  - Perfil: **Administração da Salinha** (`salinha`, padrão); quando aberto no contexto de um servidor onde ambos são membros, oferece também **Administradores do servidor** (`server`).

- **Categorias (`category`) e detalhes (`details`):**
  - **Mensagem:**
    - `harassment` — Assédio ou ofensas
    - `hate_speech` — Discurso de ódio
    - `explicit_content` — Conteúdo explícito ou gore
    - `spam_scam` — Spam, golpe ou link suspeito
    - `illegal_danger` — Conteúdo ilegal ou ameaça
    - `other` — Outro motivo
  - **Perfil:**
    - `explicit_avatar` — Avatar ou banner explícito / gore
    - `suspicious_links` — Links suspeitos ou golpe
    - `inappropriate_info` — Nome, bio ou informações inapropriadas
    - `impersonation` — Falsa identidade
    - `other` — Outro motivo
  - `details`: texto livre opcional até `500` caracteres; obrigatório quando `category === 'other'`.

- **Anti-spam, deduplicação e concorrência:**
  - Limite de `10` denúncias por hora por pessoa (`ratelimit.ByUser`).
  - Índice único parcial no banco: apenas 1 denúncia com status `open` para a mesma combinação `(reporter_id, target_type, message_id/reported_user_id, destination)`. Repetir retorna `409 already_reported`. Denunciar a mesma mensagem primeiro para `server` e depois escalar para `salinha` é permitido (destinos distintos).
  - Resolução atômica (`UPDATE ... WHERE id = $1 AND status = 'open'`): se dois administradores analisarem ao mesmo tempo, apenas o primeiro grava; o segundo recebe `409 already_resolved`.

- **Quem analisa e age:**
  - **Administradores do servidor (`destination = 'server'`):** dono do servidor (`owner_id`) e membros com permissão `permission.Administrator` (`Perm.ADMINISTRATOR`), pois dono e Administrador sempre veem todos os canais (evitando vazamento de mensagens de canais privados para moderadores comuns). Tela em **Configurações do servidor → Denúncias** (desktop/web e Android), com selo de contagem em aberto, filtros (`Em aberto` / `Resolvidas` / `Arquivadas`), atalhos de moderação reaproveitando fluxos existentes (ir para mensagem, excluir mensagem, expulsar, banir) e registro na auditoria (`report.resolve`, `report.dismiss`).
  - **Administração da Salinha (`destination = 'salinha'`):** contas listadas em `TECH_TEAM_USER_IDS` (mesmo padrão de Avisos, Propostas e Sugestões de jogos). Card exclusivo do time na aba **Melhorias** (`/melhorias/denuncias`, desktop/web) com contagem de abertas, filtros por status e tipo (`Todas` / `Mensagens` / `Perfis`), visualização do snapshot e ações `Resolver` / `Arquivar` com nota interna (`resolution_note`, até 500 caracteres).

- **Segurança na visualização das evidências:**
  - Imagens/avatares/banners em categorias sensíveis (`explicit_avatar`, `explicit_content`) iniciam borradas/ocultas atrás de um botão explícito (`Mostrar imagem` / `Ocultar imagem`).
  - Links capturados no perfil ou texto são exibidos apenas como texto plano com botão de cópia (`Copiar link`), nunca como `<a>` clicável.

- **Tempo real (WebSocket):**
  - `server:reports` `{ server_id }` na sala `server:<id>`, filtrado para quem tem `permission.Administrator`.
  - `salinha:reports` `{}` enviado via `SendToUser` para cada ID em `TECH_TEAM_USER_IDS`.

- **Fora do escopo inicial:** suspensão/banimento global de conta pelo painel da Salinha, remoção forçada de avatar global pela moderação, notificação por DM do Salinha Bot ao denunciante/admins, duplicação física de anexos/avatares em disco.

## Arquitetura

Segue o padrão do repo com **ADR 0102** ([docs/adr/0102-denuncias-com-snapshot-de-evidencia.md](../../adr/0102-denuncias-com-snapshot-de-evidencia.md)), justificando o snapshot imutável em JSONB e o roteamento dual:

- **Backend:** domínio novo `backend/internal/report` (`model`, `validation`, `snapshot`, `repository`, `service`, `handler`, `routes`), ligado em `backend/cmd/wire_reports.go`. Consome outros domínios via interfaces pequenas (`MessageLookup`, `ChannelLookup`, `ConversationLookup`, `UserLookup`, `MemberProfileLookup`, `PermissionChecker`, `AuditRecorder`, `Publisher`).
- **Desktop/Web:** `frontend/src/renderer/src/features/reports/` (sem engordar `chatStore`, `serverStore`, `UserProfileCard.tsx` ou `UserContextMenu.tsx`). Entradas no menu `Mais` da mensagem (`MessageActionsBar`), no cartão de perfil (`UserProfileCard`, inclusive para usuários sem vínculo) e no menu de contexto de usuário (`UserContextMenu`). Filas em `ServerSettingsScreen` (seção `Denúncias`) e `ImprovementsHub` (`/melhorias/denuncias`).
- **Mobile (Android):** `mobile/src/features/reports/` (cópia adaptada da lógica pura e da fila do servidor), com folha modal `ReportSheet`, ações no menu da mensagem (`MessageActionsLayer`), no cartão/menu de perfil (`ProfileActions` / `PersonSheet`, inclusive para desconhecidos) e seção `Denúncias` em configurações do servidor.
- **Entrega:** dois PRs na sequência do #783 — **PR 1** (Backend + Desktop/Web) e **PR 2** (Android, em cima do PR 1).
