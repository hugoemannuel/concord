# Plano — Botão "Convidar para a call" na visualização principal (issue #916)

- **Issue:** https://github.com/hugoemannuel/salinha/issues/916 (`Colocar botao de "Convidar para a call" na visualizacao principal`)
- **Base:** `upstream/develop` (`501c99ce7`)
- **Branch:** `feat/convidar-para-call-barra-principal`
- **Pipeline:** [docs/ai/pipeline-feature.md](../../ai/pipeline-feature.md)
- **Skills:** `superpowers` (`using-git-worktrees`, `writing-plans`, `test-driven-development`, `verification-before-completion`, `requesting-code-review`, `receiving-code-review`, `finishing-a-development-branch`) e skills do repo (`composition-patterns`, `react-best-practices`, `web-design-guidelines`).

## Diagnóstico

- Hoje [ChannelBar.tsx](../../../frontend/src/renderer/src/features/servers/components/ChannelBar.tsx) passa `onInvite={openServerInviteModal}` para `ChannelActions`. Mesmo quando o usuário está conectado em um canal de voz e vendo a tela principal da chamada, o botão de convidar na barra superior abre `ServerInviteModal` ("Convidar amigos para {servidor}") em vez de `InviteFriendsModal` ("Convidar para a call").
- Na barra lateral ([VoiceChannelRow.tsx](../../../frontend/src/renderer/src/features/servers/components/VoiceChannelRow.tsx) → [VoiceInviteButton.tsx](../../../frontend/src/renderer/src/features/servers/components/VoiceInviteButton.tsx)), o botão **"Convidar para a call"** já existe para quem está conectado na call ativa (`inviteCallId(call, channelId)`).
- No backend ([friend_invite.go](../../../backend/internal/call/friend_invite.go)), `POST /api/calls/:id/invites` permite que qualquer participante ativo da chamada convide amigos e membros do servidor — não exige `Perm.CREATE_INVITE`.
- No mobile ([CallScreen.tsx](../../../mobile/src/features/call/components/CallScreen.tsx)), `<CallInviteButton />` já fica no topo da tela da chamada abrindo `CallInviteSheet`.

## Decisões aprovadas

- **Escopo:** apenas Desktop/Web (`frontend/`). Backend e Mobile não precisam de alterações.
- **ADR:** não é necessário ADR novo — reutiliza os padrões já consolidados no repo (`inviteCallId`, `InviteFriendsModal`, `INVITE_COPY`, `Button`, `UserPlusIcon`, composição com variante explícita).
- **Conectado na call ativa do canal de voz aberto** (`voiceBarCallId(call, channelId, channel?.type) !== null`):
  - O botão da barra principal abre `InviteFriendsModal` (`Convidar para a call`) para a `callId` ativa.
  - Fica disponível para qualquer participante conectado na call, independentemente de `Perm.CREATE_INVITE`.
  - Fica visível em todas as larguras (de 360 px até telas largas): abaixo de `md` (768 px) vira botão de ícone `size-10` (40×40 px), **sem** `max-sm:hidden`, pois no celular a barra lateral fica fechada e na barra do canal de voz não há botões de fixadas, tópicos nem plugins.
  - Desconectar da call ou trocar de canal/call desmonta `CallBarInviteButton` (`key={invite.callId}`), fechando o modal automaticamente sem `useEffect` de sincronização.
- **Fora da call** (canal de texto, fórum, boas-vindas, lobby de canal de voz sem estar conectado, ou canal 18+ ainda fechado pelo `AgeGate`, onde `readableId` é `undefined`):
  - Mantém exatamente o comportamento atual: exibe **"Convidar"** para o servidor (`ServerInviteModal`) quando `canInvite` (`Perm.CREATE_INVITE` e `right !== 'topic'`), oculto abaixo de `sm` (`max-sm:hidden`).
- **Sidebar e menus:** `VoiceInviteButton` na barra lateral permanece inalterado (continua útil quando o usuário navega para outro canal enquanto está na call). O convite do servidor continua acessível no menu do servidor e no menu `•••` do canal.

## Textos de UI aprovados

| Contexto | Rótulo visível | Acessibilidade / dica |
|---|---|---|
| Conectado na call do canal aberto (`md+`) | `Convidar para a call` (`INVITE_COPY.buttonLabel`) | `<span className="max-md:sr-only">`, `title={INVITE_COPY.buttonLabel}`, `aria-haspopup="dialog"` |
| Conectado na call do canal aberto (`< md`) | Só ícone `UserPlusIcon` (botão `size-10`) | Mesmo texto via `sr-only`, `title` e `aria-haspopup="dialog"` |
| Fora da call (servidor, `CREATE_INVITE`) | `Convidar` (inalterado) | Comportamento atual (`max-sm:hidden`, `max-md:sr-only`) |

## Baseline de CRAP e god files

Contagem de linhas dos arquivos existentes envolvidos (nenhum ultrapassa 400 linhas; nenhum campo adicionado a god stores):

- `frontend/src/renderer/src/features/servers/components/ChannelBar.tsx`: **52 linhas**
- `frontend/src/renderer/src/features/servers/components/ChannelHeaderParts.tsx`: **132 linhas**
- `frontend/src/renderer/src/features/servers/pages/ServerView.tsx`: **166 linhas** (não será alterado)
- `UserPlusIcon` herda `Icon` (`shared/ui/icons/Icon.tsx`), que já define `aria-hidden="true"`.

Baseline de CRAP (16 funções medidas via `scripts/lib/ts-functions.mjs` + `scripts/lib/crap.mjs` sobre cobertura v8 de `ChannelHeaderParts.test.tsx` e `ServerView.test.tsx`, limite 15):

| Local | Função | Complexidade | Cobertura | CRAP |
|---|---|---|---|---|
| `frontend/src/renderer/src/features/servers/components/ChannelBar.tsx:10` | `hasChat` | 2 | 100% | 2.0 |
| `frontend/src/renderer/src/features/servers/components/ChannelBar.tsx:14` | `ChannelBar` | 2 | 100% | 2.0 |
| `frontend/src/renderer/src/features/servers/components/ChannelBar.tsx:27` | `<anônima>` | 1 | 100% | 1.0 |
| `frontend/src/renderer/src/features/servers/components/ChannelBar.tsx:41` | `<anônima>` | 1 | 100% | 1.0 |
| `frontend/src/renderer/src/features/servers/components/ChannelBar.tsx:41` | `<anônima>` | 1 | 100% | 1.0 |
| `frontend/src/renderer/src/features/servers/components/ChannelBar.tsx:42` | `<anônima>` | 1 | 100% | 1.0 |
| `frontend/src/renderer/src/features/servers/components/ChannelHeaderParts.tsx:13` | `ChannelMark` | 3 | 100% | 3.0 |
| `frontend/src/renderer/src/features/servers/components/ChannelHeaderParts.tsx:20` | `ChannelTitle` | 3 | 100% | 3.0 |
| `frontend/src/renderer/src/features/servers/components/ChannelHeaderParts.tsx:56` | `ChannelActions` | 8 | 100% | 8.0 |
| `frontend/src/renderer/src/features/servers/components/ChannelHeaderParts.tsx:111` | `ServerSearch` | 1 | 100% | 1.0 |
| `frontend/src/renderer/src/features/servers/components/ChannelHeaderParts.tsx:112` | `<anônima>` | 1 | 100% | 1.0 |
| `frontend/src/renderer/src/features/servers/components/ChannelHeaderParts.tsx:113` | `<anônima>` | 1 | 100% | 1.0 |
| `frontend/src/renderer/src/features/servers/components/ChannelHeaderParts.tsx:119` | `<anônima>` | 1 | 100% | 1.0 |
| `frontend/src/renderer/src/features/servers/components/ChannelHeaderParts.tsx:120` | `<anônima>` | 2 | 100% | 2.0 |
| `frontend/src/renderer/src/features/servers/components/ChannelHeaderParts.tsx:128` | `<anônima>` | 3 | 100% | 3.0 |
| `frontend/src/renderer/src/features/servers/components/ChannelHeaderParts.tsx:129` | `<anônima>` | 1 | 100% | 1.0 |

> **Nota de ambiente (Windows/OneDrive):** `vitest related` dentro de `crap.mjs` e `affected-tests.mjs` demora mais de 60 s em cold start ao varrer o grafo de módulos. Na etapa de verificação (`pr`), usar timeout adequado e, se necessário, calcular a cobertura v8 diretamente sobre os testes afetados com `scripts/lib/ts-functions.mjs` + `scripts/lib/crap.mjs`.

## Arquitetura e mapa de arquivos

| Ação | Arquivo | Responsabilidade |
|---|---|---|
| Criar | `frontend/src/renderer/src/features/servers/lib/channelBarInvite.ts` | Tipos e funções puras: `ChannelBarInvite`, `voiceBarCallId` (reaproveita `inviteCallId`, retorna `string \| null` primitivo para seletor Zustand sem re-renders extras) e `channelBarInvite(callId, canInvite)`. |
| Criar | `frontend/src/renderer/src/features/servers/lib/channelBarInvite.test.ts` | Testes unitários de todos os cenários da regra pura. |
| Criar | `frontend/src/renderer/src/features/servers/components/ChannelBarInviteButton.tsx` | Variante explícita para `'none'`, `'server'` e `'call'`. Subcomponente interno `CallBarInviteButton` montado com `key={invite.callId}` gerenciando `open` e `InviteFriendsModal`. |
| Criar | `frontend/src/renderer/src/features/servers/components/ChannelBarInviteButton.test.tsx` | Testes do botão e do ciclo abrir/fechar/desmontar do modal. |
| Alterar | `frontend/src/renderer/src/features/servers/components/ChannelHeaderParts.tsx` | Troca `canInvite`/`onInvite` em `ChannelActions` por `invite: ChannelBarInvite` e `onInviteServer: () => void`, delegando para `ChannelBarInviteButton`. |
| Alterar | `frontend/src/renderer/src/features/servers/components/ChannelHeaderParts.test.tsx` | Atualiza os testes de `ChannelActions` para o novo contrato. |
| Alterar | `frontend/src/renderer/src/features/servers/components/ChannelBar.tsx` | Lê `callId` com seletor primitivo `useCallStore((s) => voiceBarCallId(s, channelId, channel?.type))` e passa `invite={channelBarInvite(callId, canInvite)}` e `onInviteServer={openInviteModal}`. |
| Criar | `frontend/src/renderer/src/features/servers/components/ChannelBar.test.tsx` | Testes da barra nos modos canal de texto, lobby de voz, voz conectado (com e sem `CREATE_INVITE`) e canal 18+ fechado (`channelId = undefined`). |
| Alterar | `frontend/src/renderer/src/features/servers/components/ServerViewLayout.tsx` | Adiciona `@container` ao wrapper da barra do canal para o botão de convite da call reagir à largura real da barra (incluindo com o chat da call aberto ao lado). |
| Alterar | `frontend/src/renderer/src/features/servers/pages/ServerView.test.tsx` | Atualiza o mock de `ChannelActions` e `useCallStore`, e verifica `@container` na barra do cabeçalho (`ServerView.tsx` permanece intocado). |

## Etapas de execução (TDD + Superpowers)

- [x] **Tarefa 1 — Lógica pura `channelBarInvite` (`superpowers:test-driven-development`)**
  - Escrever `channelBarInvite.test.ts` cobrindo:
    1. Canal de voz conectado e ativo → `voiceBarCallId` retorna `callId` e `channelBarInvite` retorna `{ kind: 'call', callId }`.
    2. Canal de voz conectado sem `CREATE_INVITE` → ainda retorna `{ kind: 'call', callId }`.
    3. Canal de voz em lobby (não conectado) com `canInvite=true` → `voiceBarCallId` retorna `null` e `channelBarInvite` retorna `{ kind: 'server' }`.
    4. Canal de voz em lobby com `canInvite=false` → `{ kind: 'none' }`.
    5. Canal de texto (mesmo conectado em uma call de outro canal) → `voiceBarCallId` retorna `null` e segue `canInvite`.
    6. Canal de fórum → `voiceBarCallId` retorna `null` e segue `canInvite`.
    7. Canal indefinido / 18+ fechado pelo `AgeGate` (`channelId = undefined`) → `voiceBarCallId` retorna `null` e segue `canInvite`.
    8. Chamada em estado `connecting`, tipo `dm`, ou sem `callId` → `voiceBarCallId` retorna `null`.
  - Confirmar falha do teste pelo motivo certo (módulo inexistente).
  - Implementar `channelBarInvite.ts` com funções pequenas (complexidade ≤ 4).
  - Rodar `node scripts/affected-tests.mjs loop` e confirmar verde.

- [x] **Tarefa 2 — Componente `ChannelBarInviteButton` (`superpowers:test-driven-development`)**
  - Escrever `ChannelBarInviteButton.test.tsx` cobrindo:
    1. `kind: 'none'` → não renderiza nada.
    2. `kind: 'server'` → botão `Convidar` com `max-sm:hidden`, `max-md:sr-only`, `aria-label` implícito e disparo de `onInviteServer` ao clicar.
    3. `kind: 'call'` → botão com `INVITE_COPY.buttonLabel` (`Convidar para a call`), **sem** `max-sm:hidden`, com `max-md:sr-only`, `title={INVITE_COPY.buttonLabel}`, `aria-haspopup="dialog"`, alvo de toque `size-10` abaixo de `md`.
    4. Ao clicar em `kind: 'call'`, abre `InviteFriendsModal` com o `callId` correto; ao fechar, fecha o modal.
    5. Ao desconectar (`kind: 'call'` → `'none'`/`'server'`) ou trocar `callId` (graças a `key={invite.callId}`), o modal fecha/desmonta automaticamente.
  - Confirmar falha, implementar `ChannelBarInviteButton.tsx` usando `Button`, `UserPlusIcon`, `InviteFriendsModal`, `INVITE_COPY` e tokens de `assets/theme.css`.
  - Rodar `node scripts/affected-tests.mjs loop` e confirmar verde.

- [x] **Tarefa 3 — Integração em `ChannelHeaderParts`, `ChannelBar` e `ServerView.test` (`superpowers:test-driven-development`)**
  - Atualizar `ChannelHeaderParts.test.tsx` e criar `ChannelBar.test.tsx` (incluindo cenário com `channelId = undefined`, voz conectado sem `CREATE_INVITE` e voz em lobby com `CREATE_INVITE`).
  - Atualizar mock de `ChannelActions` em `ServerView.test.tsx`.
  - Refatorar `ChannelActions` em `ChannelHeaderParts.tsx` para receber `invite: ChannelBarInvite` e `onInviteServer: () => void` (delegando para `ChannelBarInviteButton`).
  - Atualizar `ChannelBar.tsx` para selecionar `callId` com `useCallStore((s) => voiceBarCallId(s, channelId, channel?.type))` e passar `channelBarInvite(callId, canInvite)`.
  - Rodar testes afetados e confirmar verde.

- [x] **Tarefa 4 — Revisão de UI e Responsividade**
  - Aplicada a skill `web-design-guidelines` nos arquivos criados/alterados.
  - Ajuste pós-revisão: `@container` no wrapper da barra em `ServerViewLayout.tsx` + `@max-[379px]:sr-only` / `@max-[379px]:size-10` e `whitespace-nowrap` no modo call de `ChannelBarInviteButton.tsx`, `type="button"` explícito, `UserPlusIcon size={16}` e `title="Convidar"` no modo servidor.

- [x] **Tarefa 5 — Verificação pré-PR (`superpowers:verification-before-completion`)**
  - Executada no worktree isolado `.superpowers/worktrees/issue-916`: 6/6 arquivos de teste (52/52 testes) verdes, `tsc --noEmit` (node + web), `check-structure.mjs` e `check-design.mjs` verdes.
  - CRAP final: **25/25 funções com 100% de cobertura, CRAP máximo 7.0** (`ChannelActions` caiu de 8.0 → 7.0; novas funções ≤ 3.0; `ServerViewLayout` 5.0).

- [ ] **Tarefa 6 — Revisão de código e PR**
  - Subagente revisor com contexto limpo (`superpowers:requesting-code-review`) contra este plano e a issue #916.
  - Tratar achados relevantes (`superpowers:receiving-code-review`).
  - Commit em português convencional (ex.: `feat(call): botão Convidar para a call na barra principal`), **sem** atribuição de IA.
  - Pedir confirmação explícita do usuário antes de push e abertura do PR (`superpowers:finishing-a-development-branch`) para `develop`, preenchendo `.github/pull_request_template.md` com CRAP antes/depois e evidências responsivas.

## Critérios de aceite

- Conectado em um canal de voz e vendo a tela principal dele, o botão de convidar no topo exibe **"Convidar para a call"** (só ícone abaixo de 768 px) e abre `InviteFriendsModal` para a call ativa — mesmo sem `Perm.CREATE_INVITE`.
- Em canal de texto, fórum, boas-vindas, lobby de voz (desconectado) ou canal 18+ fechado, o botão mantém o comportamento de convidar para o servidor (quando `canInvite` é verdadeiro).
- Desconectar da call ou trocar de canal enquanto o modal está aberto fecha o modal automaticamente.
- `VoiceInviteButton` na barra lateral continua funcionando como antes.
- Todas as funções tocadas ficam com CRAP ≤ 15, `check-structure.mjs` e `check-design.mjs` verdes, e `affected-tests.mjs pr --base upstream/develop` passa sem erros.
