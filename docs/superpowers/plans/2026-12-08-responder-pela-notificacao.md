# Responder pela notificação: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** botão "Responder" com caixa de texto na notificação de mensagem do app Android, que envia sem abrir o app.

**Architecture:** o backend manda o push de `dm`/`mention` só de dados com `categoryId`. O `expo-notifications` desenha a notificação com uma ação `textInput`. A resposta chega pela tarefa do `expo-task-manager` (app fora da frente) ou pelo listener (app na frente), e uma função testável envia por HTTP.

**Tech Stack:** Go (`internal/platform/fcm`, `internal/push`), Expo SDK 58 (`expo-notifications` 58.1.7, `expo-task-manager` novo), Jest (jest-expo).

**Spec:** `docs/superpowers/specs/2026-12-08-responder-pela-notificacao-design.md` · ADR `docs/adr/0091-resposta-pela-notificacao-no-android.md`

## Global Constraints

- Nome da categoria: `message_reply` (backend e app). Id da ação: `reply`.
- Textos exatos: botão `Responder`; `submitButtonTitle` `Responder`; placeholder `Mensagem`; título de falha `Não deu para enviar`; corpo genérico `Toque para abrir a conversa e tentar de novo.`; modo lento `Modo lento: espere um pouco para mandar outra mensagem.`; sem permissão `Você não pode mandar mensagens aqui.`
- Chaves do push só de dados: `title`, `message`, `body` (JSON de `Data`), `categoryId`, `channelId`, `tag` (= `message_id`), mais as chaves de `Data` soltas.
- Única dependência nova: `expo-task-manager` (versão do SDK 58, via `npx expo install`). Nenhuma outra.
- CRAP ≤ 15 em toda função tocada; nenhum campo novo em god store.
- Código, comentários e commits em português; sem atribuição de IA nos commits.

## Review Focus

1. **App em segundo plano mas vivo:** o `expo-notifications` entrega a resposta à tarefa **e** ao listener ao mesmo tempo (`ExpoHandlingDelegate.handleNotificationResponse`). A mensagem tem que sair uma vez só. Coberto na Task 4 (o listener ignora com `AppState` diferente de `active`) e na Task 3 (deduplicação por `identifier`).
2. **Formato do payload da tarefa:** o bundle é `{ actionIdentifier, userText, notification: { request: { identifier, content: { data } } } }`, mas pode chegar embrulhado (`{ data: … }` ou `{ response: … }`) e o `content.data` pode vir como string JSON. Coberto na Task 3 (`parseReplyResponse` aceita as três formas).
3. **Sessão com o app fechado:** o `authStore` começa vazio no JS recém-iniciado e o `bindSession` não foi chamado. Coberto na Task 4 (`ensureTaskSession`).
4. **Aviso de falha com o app aberto:** o handler de primeiro plano só mostra o que tem `in_app: true`. O aviso de falha precisa levar `in_app: true`, senão some calado. Coberto na Task 3.
5. **APK antigo e rota:** o `content.data` vem do `body` JSON e precisa manter `type`, `conversation_id` etc. para `routeForNotification`. Coberto na Task 1 (o `body` decodifica para o mesmo `Data`).

---

### Task 1: FCM monta push só de dados quando há categoria

**Files:**
- Modify: `backend/internal/platform/fcm/client.go` (`Message` + extrair `buildPayload` de `Send`)
- Test: `backend/internal/platform/fcm/payload_test.go` (novo)

**Interfaces:**
- Produces: `Message.Category string`; `func buildPayload(m Message) map[string]any` (o corpo `{"message": …}` inteiro).

- [ ] **Step 1: testes que falham** em `payload_test.go`:
  - `TestBuildPayloadSemCategoriaIgualAoDeHoje`: `Message{Token:"t", Title:"Ana", Body:"oi", Data:{"type":"dm"}}` → `message.notification == {"title":"Ana","body":"oi"}`, `message.data == Data`, `message.android == {"priority":"HIGH","notification":{"channel_id":"mensagens"}}`. Mesmo teste com `Channel:"chamadas"` → `channel_id` `chamadas`.
  - `TestBuildPayloadComCategoriaSoDados`: `Message{Token:"t", Title:"Ana", Body:"oi", Category:"message_reply", Data:{"type":"dm","conversation_id":"c1","message_id":"m1"}}` → sem chave `notification` em `message` e em `message.android`; `message.android == {"priority":"HIGH"}`; `data.title=="Ana"`, `data.message=="oi"`, `data.categoryId=="message_reply"`, `data.channelId=="mensagens"`, `data.tag=="m1"`, `data.type=="dm"`, `data.conversation_id=="c1"`; `json.Unmarshal(data.body)` igual a `Data`.
  - `TestBuildPayloadComCategoriaSemMessageID`: sem `message_id` em `Data` → sem chave `tag`.
- [ ] **Step 2:** `go test ./internal/platform/fcm -run TestBuildPayload` → FAIL (`buildPayload` indefinido).
- [ ] **Step 3:** implementar `buildPayload`, com o ramo só de dados numa função à parte (`dataOnlyPayload`), e `Send` passa a usar `json.Marshal(buildPayload(m))`. `Data` nunca é mutado (copie o map).
- [ ] **Step 4:** `go test ./internal/platform/fcm` → PASS (os testes antigos de `Send` também).
- [ ] **Step 5:** commit `feat(push): FCM manda push só de dados quando a mensagem tem categoria`.

### Task 2: notificador marca DM e menção com a categoria

**Files:**
- Modify: `backend/internal/push/notifier.go` (const `ReplyCategory = "message_reply"`; `Category` nas mensagens de `dm` e `mention`)
- Test: `backend/internal/push/notifier_test.go` (asserções nos testes existentes, via `fakeSender`)

**Interfaces:**
- Consumes: `fcm.Message.Category` (Task 1).

- [ ] **Step 1:** nos testes existentes de DM (`TestDM`), grupo e menção, verificar `sent.Category == "message_reply"`. Nos de pedido de amizade e de convite de chamada, verificar `Category == ""`.
- [ ] **Step 2:** `go test ./internal/push -run 'TestDM|Mention|Friend|Call'` → FAIL nas asserções de `Category`.
- [ ] **Step 3:** adicionar `Category: ReplyCategory` nos dois `fcm.Message`.
- [ ] **Step 4:** `go test ./internal/push` → PASS.
- [ ] **Step 5:** commit `feat(push): DM e menção saem com a categoria de resposta`.

### Task 3: lógica da resposta no app (pura + envio)

**Files:**
- Create: `mobile/src/features/notifications/lib/quickReply.ts` + `quickReply.test.ts`
- Create: `mobile/src/features/notifications/lib/quickReplySend.ts` + `quickReplySend.test.ts`

**Interfaces:**
- Produces (`quickReply.ts`):
  - `REPLY_CATEGORY = 'message_reply'`, `REPLY_ACTION = 'reply'`, `REPLY_TEXTS` (os textos de botão e falha das Global Constraints).
  - `type ReplyTarget = { kind: 'conversation'; id: string } | { kind: 'channel'; id: string; replyToId?: string }`
  - `replyTarget(data: Record<string, unknown> | undefined): ReplyTarget | null`: `dm` com `conversation_id` → conversation; `mention` com `channel_id` → channel com `replyToId` = `message_id` (se houver); o resto → `null`.
  - `isRepliable(data): boolean`
  - `failureText(err: unknown): string`: `ApiError` 429 com `code === 'slowmode'` → modo lento; `ApiError` 403 → sem permissão; o resto → genérico.
  - `interface QuickReplyInput { identifier: string; text: string; data: Record<string, unknown> }`
  - `parseReplyResponse(raw: unknown): QuickReplyInput | null`: aceita a resposta direto, embrulhada em `.data` ou em `.response`. Exige `actionIdentifier === 'reply'`. `content.data` pode vir como objeto ou string JSON (string inválida vira `{}`). Sem `identifier` → `null`.
- Produces (`quickReplySend.ts`):
  - `interface QuickReplyDeps { sendConversation(id, text): Promise<{ id: string }>; sendChannel(id, text, replyToId?): Promise<unknown>; markRead(conversationId, messageId): Promise<void>; dismiss(identifier): Promise<void>; presentFailure(body: string, data: Record<string, unknown>): Promise<void> }`
  - `sendQuickReply(input: QuickReplyInput, deps?: QuickReplyDeps): Promise<'sent' | 'failed' | 'skipped'>`. O padrão `defaultDeps` liga a `sendConversationMessage`, `sendChannelMessage(id, text, { replyToId })`, `markConversationRead`, `Notifications.dismissNotificationAsync` e `Notifications.scheduleNotificationAsync({ content: { title: 'Não deu para enviar', body, data: { ...data, in_app: true } }, trigger: { channelId: 'mensagens' } })`.

- [ ] **Step 1: testes `quickReply.test.ts`:**
  - `replyTarget` em DM, grupo (`conversation_type: 'group'` → conversation), menção com e sem `message_id`, `friend_request` → `null`, `call_invite` → `null`, DM sem `conversation_id` → `null`, `undefined` → `null`.
  - `failureText(new ApiError(429, 'x', 'slowmode'))` → texto de modo lento; `ApiError(403, 'x')` → sem permissão; `new Error('rede')` e `ApiError(500, 'x')` → genérico.
  - `parseReplyResponse` com as três formas (direta, `{data: r}`, `{response: r}`), com `content.data` objeto e string JSON; `actionIdentifier: 'expo.modules.notifications.actions.DEFAULT'` → `null`; sem `identifier` → `null`; `userText` ausente → `text: ''`.
- [ ] **Step 2: testes `quickReplySend.test.ts`** (deps falsas com `jest.fn`):
  - DM: `sendConversation('c1','oi')`, depois `markRead('c1', <id devolvido>)` e `dismiss('n1')` → `'sent'`.
  - Menção: `sendChannel('ch1','oi','m9')`, sem `markRead`, `dismiss` → `'sent'`.
  - Texto `'   '`: nada enviado, `dismiss('n1')` → `'skipped'`.
  - Envio rejeita com `ApiError(429,'x','slowmode')`: `presentFailure(<modo lento>, data)`, sem `markRead`, `dismiss('n1')` → `'failed'`.
  - `markRead` rejeita: ainda `'sent'`.
  - Push não respondível (`friend_request`): nada enviado → `'skipped'`.
  - Deduplicação: duas chamadas seguidas com o mesmo `identifier` e o mesmo texto → um envio só; a segunda devolve `'skipped'`.
- [ ] **Step 3:** `npx jest src/features/notifications/lib/quickReply` → FAIL (módulos inexistentes).
- [ ] **Step 4:** implementar os dois arquivos. Deduplicação: `Set` em memória do módulo com `identifier + '\n' + text`, posto antes do envio.
- [ ] **Step 5:** `npx jest src/features/notifications/lib/quickReply` → PASS.
- [ ] **Step 6:** commit `feat(mobile): envio da resposta pela notificação`.

### Task 4: categoria, tarefa em segundo plano e listener

**Files:**
- Add dep: `cd mobile && npx expo install expo-task-manager` (atualiza `package.json` e `yarn.lock`)
- Modify: `mobile/jest.setup.js`: no mock de `expo-notifications`, adicionar `setNotificationCategoryAsync`, `registerTaskAsync`, `dismissNotificationAsync` (`jest.fn().mockResolvedValue(…)`) e `DEFAULT_ACTION_IDENTIFIER: 'expo.modules.notifications.actions.DEFAULT'`; novo `jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }))`
- Create: `mobile/src/features/notifications/lib/replyCategory.ts` + teste
- Create: `mobile/src/features/notifications/lib/taskSession.ts` + teste
- Create: `mobile/src/features/notifications/lib/quickReplyTask.ts` + teste
- Create: `mobile/index.ts`; Modify: `mobile/package.json` `"main": "index.ts"`
- Modify: `mobile/src/features/notifications/lib/expoPush.ts` (+ teste): `ensureChannel` chama `registerReplyCategory()` e `registerQuickReplyTask()`; `presentInApp` põe `categoryIdentifier: REPLY_CATEGORY` quando `isRepliable(data)`; `onNotificationTap` só repassa o toque comum (`actionIdentifier === DEFAULT_ACTION_IDENTIFIER`); novo `onQuickReply(cb: (input: QuickReplyInput) => void): () => void` que repassa `parseReplyResponse(response)` não nulo **somente com `AppState.currentState === 'active'`**
- Modify: `mobile/src/features/notifications/hooks/useNotificationTap.ts` (+ teste): assina também `onQuickReply(sendQuickReply)`

**Interfaces:**
- Consumes: `REPLY_CATEGORY`, `REPLY_ACTION`, `REPLY_TEXTS`, `isRepliable`, `parseReplyResponse`, `QuickReplyInput`, `sendQuickReply` (Task 3).
- Produces: `registerReplyCategory(): Promise<void>`; `ensureTaskSession(): Promise<boolean>`; `QUICK_REPLY_TASK = 'salinha-quick-reply'`; `runQuickReplyTask(raw: unknown, deps?: { ensureSession(): Promise<boolean>; send(input: QuickReplyInput): Promise<unknown> }): Promise<void>`; `registerQuickReplyTask(): Promise<void>`; `onQuickReply`.

- [ ] **Step 1: testes que falham:**
  - `replyCategory.test.ts`: `setNotificationCategoryAsync` chamado com `('message_reply', [{ identifier: 'reply', buttonTitle: 'Responder', textInput: { submitButtonTitle: 'Responder', placeholder: 'Mensagem' }, options: { opensAppToForeground: false } }])`.
  - `taskSession.test.ts`: store `status: 'loading'` e `loadTokens` mockado com tokens → depois de `ensureTaskSession()`, store `signedIn` com os tokens e `session().tokens()` devolve esses tokens → `true`; store já `signedIn` → `loadTokens` não é chamado → `true`; sem tokens salvos → `false`.
  - `quickReplyTask.test.ts`: `defineTask` chamado com `'salinha-quick-reply'` na importação; `runQuickReplyTask(respostaReply, deps)` → `ensureSession` e depois `send(input)`; payload que não é resposta (push só de dados que também acorda a tarefa, `{ data: { title: 'x' } }`) → nem `ensureSession` nem `send`; `ensureSession` → `false` → sem `send`; `registerQuickReplyTask()` → `registerTaskAsync('salinha-quick-reply')`.
  - `expoPush.test.ts`: `ensureChannel` também registra a categoria e a tarefa; `presentInApp` com `type: 'dm'` + `conversation_id` → `content.categoryIdentifier === 'message_reply'`; com `type: 'friend_request'` → sem `categoryIdentifier`; `onNotificationTap` ignora resposta com `actionIdentifier: 'reply'`; `onQuickReply` repassa a resposta `reply` com `AppState.currentState = 'active'` e ignora com `'background'`.
  - `useNotificationTap.test.tsx`: com o mock de `../lib/expoPush` ganhando `onQuickReply`, a resposta repassada chama `sendQuickReply` (mock de `../lib/quickReplySend`) e não chama `router.push`.
- [ ] **Step 2:** `npx jest src/features/notifications` → FAIL pelos motivos acima.
- [ ] **Step 3:** instalar `expo-task-manager`, atualizar `jest.setup.js` e implementar. `ensureTaskSession`: se `useAuthStore.getState().status !== 'signedIn'`, `await restore()`; então `bindAuthSession()`; devolve `status === 'signedIn'`. `index.ts`: `import './src/features/notifications/lib/quickReplyTask'` e depois `import 'expo-router/entry'`. `defineTask` chama `runQuickReplyTask(data)` e engole o erro (o envio já trata a falha).
- [ ] **Step 4:** `npx jest src/features/notifications` → PASS; `cd mobile && yarn typecheck` → sem erros.
- [ ] **Step 5:** commit `feat(mobile): Responder na notificação, com o app aberto ou fechado`.

### Task 5: verificação final

- [ ] `node scripts/affected-tests.mjs pr` verde (guardar a saída para o PR).
- [ ] `node scripts/crap.mjs` sem função acima de 15. Comparar com o baseline em `C:\Users\hugoe\AppData\Local\Temp\claude\s\708523957352\scratchpad\crap-antes.txt`.
- [ ] ADR 0091 passa de "proposto" para "aceito"; commit `docs: spec, plano e ADR da resposta pela notificação`, junto com a spec e este plano.
- [ ] Roteiro de teste no aparelho (seção "Verificação de ponta a ponta" da spec) vai no corpo do PR como pendência manual: precisa de APK e aparelho real.
