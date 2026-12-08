# Responder pela notificação (app Android)

- Data: 2026-12-08
- ADR: [0091](../../adr/0091-resposta-pela-notificacao-no-android.md) (dependência nova `expo-task-manager` + push só de dados)

## Objetivo

Responder uma mensagem pela própria notificação no app Android, como no WhatsApp.
Chega a notificação, a pessoa toca em **Responder**, digita na caixa que abre ali
mesmo e envia sem abrir o app. Funciona com o app aberto, em segundo plano e fechado
(mas não depois de "Forçar parada", que corta qualquer push).

Só o app Android (`mobile/`). Desktop e web ficam fora (ver Fora de escopo).

## Decisões

| Decisão | Por quê |
|---|---|
| "Responder" em **DM, grupo e menção em canal** | O usuário pediu "em tudo que for possível". Pedido de amizade e chamada não têm texto para responder. |
| Em **DM/grupo**, a resposta é uma mensagem normal na conversa | Igual ao WhatsApp. |
| Em **menção em canal**, a resposta entra **citando** a mensagem que mencionou (`reply_to_id` = `message_id` do push) | Num canal movimentado, uma mensagem solta perde o contexto. O push já leva o `message_id` e o app já manda resposta citando. |
| Responder numa DM/grupo **marca a conversa como lida** (`POST /conversations/:id/read`) | Igual ao WhatsApp. Canal não tem "lida" no servidor, então nada muda lá. |
| Deu certo: a notificação **some** | Igual ao WhatsApp. O Android mostra o "enviando" na própria caixa até a notificação ser fechada. |
| Falhou: aparece uma notificação de falha, e tocar nela **abre a conversa** | O Android não guarda o texto digitado, então ele se perde. O usuário aceitou. |
| Caminho A do ADR 0091: `expo-notifications` (categoria com `textInput`) + `expo-task-manager` + push de mensagem só de dados | Tudo em TS, com o mínimo de coisa nova. Os caminhos B (nativo em Kotlin) e C (abrir o app) estão no ADR. |
| Só o push de `dm` e `mention` vira só de dados; `friend_request` e `call_invite` continuam como estão | Esses não precisam do botão e já funcionam. Menos risco. |
| A notificação desenhada com o app aberto (`presentInApp`) também ganha o "Responder" | Mesmo comportamento com o app aberto ou fechado. |

## Arquitetura

### Backend

**`backend/internal/platform/fcm/client.go`**: `Message` ganha `Category string`. Com
`Category` vazio, o payload continua idêntico ao de hoje. Com `Category` preenchido, o
payload vira **só de dados**:

```json
{ "message": {
  "token": "...",
  "data": {
    "title": "<Title>", "message": "<Body>",
    "body": "<JSON de Data>",
    "categoryId": "<Category>", "channelId": "<Channel ou mensagens>",
    "tag": "<message_id, se houver>",
    "...": "as chaves de Data, soltas, como hoje"
  },
  "android": { "priority": "HIGH" }
} }
```

- `body` em JSON vira o `content.data` que o app já lê (`notificationRoute.ts`,
  `useNotificationTap`), por isso os APKs antigos continuam abrindo a conversa no toque.
- `tag` vira o identificador da notificação no aparelho (lido pelo
  `FirebaseMessagingDelegate.getNotificationIdentifier`). É com ele que o app fecha a
  notificação depois de responder.
- Os nomes das chaves (`title`, `message`, `body`, `categoryId`, `channelId`, `tag`)
  são os que o `expo-notifications` 58.1.7 lê (`NotificationData.kt`,
  `FirebaseNotificationTrigger.kt`).
- A montagem do payload sai de `Send` para uma função pura (`buildPayload(m Message)`),
  para manter o CRAP baixo e testar as duas formas sem HTTP.

**`backend/internal/push/notifier.go`**: as mensagens `dm` e `mention` passam
`Category: "message_reply"`, uma constante no pacote `push`, com o mesmo nome usado no
app. Nada mais muda: destinatários, Não perturbe e silenciados continuam iguais.

### App (`mobile/`)

Tudo em `src/features/notifications/`, a pasta que já cuida de push:

| Arquivo | Responsabilidade |
|---|---|
| `lib/quickReply.ts` (novo) | Puro: dado o `data` da notificação e o texto, decide **para onde** enviar (`{ kind: 'conversation', id }` ou `{ kind: 'channel', id, replyToId }`) ou `null` se o push não é respondível. Também mapeia o erro do envio para o texto de falha (slowmode, permissão, genérico). |
| `lib/quickReplySend.ts` (novo) | Executa: envia (`sendConversationMessage` / `sendChannelMessage` com `replyToId`, já existentes em `features/chat/api/messages.ts`), marca a DM/grupo como lida (`markConversationRead` com o id da mensagem enviada), fecha a notificação (`dismissNotificationAsync(identifier)`) ou mostra a de falha. Recebe as dependências por parâmetro para o teste. |
| `lib/replyCategory.ts` (novo) | Registra a categoria `message_reply` com a ação `reply` (`textInput: { submitButtonTitle, placeholder }`, `opensAppToForeground: false`). Chamado no `ensureChannel` do `expoPlatform`. |
| `lib/quickReplyTask.ts` (novo) | `TaskManager.defineTask` + `Notifications.registerTaskAsync`. A tarefa recebe a resposta (`actionIdentifier === 'reply'`, `userText`, `notification.request`), garante a sessão e chama `quickReplySend`. Ignora o que não for resposta (push só de dados que chega também acorda a tarefa). |
| `lib/taskSession.ts` (novo) | Garante a sessão fora da tela: se o `authStore` ainda não tem tokens (app fechado, JS recém-iniciado), carrega do `secureTokens` e liga o `bindAuthSession`. O refresh de token do `client.ts` continua valendo e salva no secure-store como hoje. |
| `lib/expoPush.ts` (alterado) | `presentInApp` passa `categoryIdentifier: 'message_reply'` em `dm`/`mention`. `onNotificationTap` passa a separar o toque comum da ação `reply`: com o app aberto, a resposta chega por esse listener e vai para `quickReplySend`, sem navegar. |
| `hooks/useNotificationTap.ts` (alterado) | Repassa a ação `reply` para o envio em vez de abrir a rota. |
| `mobile/index.ts` (novo) + `package.json` `"main": "index.ts"` | Entrada que importa `lib/quickReplyTask` **antes** de `expo-router/entry`. Tarefa do TaskManager precisa ser definida no escopo global do bundle, e com o app fechado nenhuma rota é montada. |

`expoPush.ts` hoje tem 74 linhas, e o que for novo vai para os arquivos
novos, sem inchar o `expoPush.ts`. Nenhum god store recebe campo novo.

### Fluxo de dados

1. Backend → FCM: push só de dados com `categoryId: message_reply`.
2. Aparelho: o `FirebaseMessagingService` do `expo-notifications` desenha a notificação
   com o botão **Responder** (a categoria já foi registrada no primeiro uso do app).
3. Toque em Responder → caixa de texto → enviar.
   - App fora da frente: o `expo-notifications` roda a tarefa do TaskManager.
   - App na frente: a resposta chega pelo `addNotificationResponseReceivedListener`.
4. `quickReplySend`: POST da mensagem → (DM/grupo) POST `/read` → fecha a notificação.
   Em erro, mostra a notificação de falha no canal `mensagens`, com o mesmo `data` da
   original (o toque abre a conversa) e sem a categoria.

## Erros

| Situação | O que acontece |
|---|---|
| `429` com `code: "slowmode"` | Falha com o texto de modo lento. |
| `403` | Falha com o texto de permissão. |
| Sem rede, `5xx`, timeout | Falha com o texto genérico. |
| Sessão recusada no refresh | Falha com o texto genérico. O `expire()` do authStore segue como hoje. |
| Texto vazio ou só espaços | Não envia e só fecha a notificação. |
| Push sem `conversation_id`/`channel_id` | Não é respondível: a categoria nem é posta. |
| Falha ao marcar como lida | Ignorada, porque a mensagem já foi. |

## Textos aprovados

| Onde | Texto |
|---|---|
| Botão na notificação | Responder |
| Dica dentro da caixa de texto | Mensagem |
| Título do aviso de falha | Não deu para enviar |
| Corpo do aviso de falha (genérico) | Toque para abrir a conversa e tentar de novo. |
| Corpo do aviso de falha (modo lento) | Modo lento: espere um pouco para mandar outra mensagem. |
| Corpo do aviso de falha (sem permissão) | Você não pode mandar mensagens aqui. |

O botão de enviar dentro da caixa (`submitButtonTitle`) usa **Responder**, o mesmo
texto aprovado do botão.

## Responsivo

Não há tela nova no app: a interface é a notificação do sistema, que o Android desenha
igual em qualquer largura. Nada a ajustar de 360 px para cima.

## Testes (TDD)

- **Go** `fcm`: `buildPayload` sem `Category` igual ao de hoje (regressão); com
  `Category`, sem bloco `notification`, com `title`/`message`/`body` JSON/`categoryId`/
  `channelId`/`tag` e as chaves soltas.
- **Go** `push`: `dm` e `mention` saem com `Category`; `friend_request` e `call_invite`
  saem sem.
- **Jest** `quickReply`: destino de DM, grupo e menção (com `replyToId`); `null` para
  push sem id e para tipos não respondíveis; mapeamento dos erros para os textos.
- **Jest** `quickReplySend`: sucesso (envia, marca lida só em conversa, fecha a
  notificação); falha (mostra a de falha com o `data` original e não marca lida); texto
  vazio.
- **Jest** `taskSession`: hidrata do secure-store quando o store está vazio; não mexe
  quando já tem tokens.
- **Jest** `expoPush`/`useNotificationTap`: a ação `reply` vai para o envio e não
  navega; o toque comum continua navegando; `presentInApp` põe a categoria em
  `dm`/`mention`.

## Fora de escopo

- Desktop Electron (o toast com resposta no Windows é outra implementação) e web (a API
  de notificação do navegador não tem caixa de resposta).
- iOS.
- Agrupar várias mensagens da mesma conversa numa notificação só (estilo
  `MessagingStyle`).
- Mostrar a resposta enviada dentro da notificação, como o WhatsApp faz por um
  instante.
- Guardar o texto digitado quando o envio falha.
- Ações de "Atender/Recusar" na notificação de chamada e "Marcar como lida" sem
  responder.

## Verificação de ponta a ponta

1. `node scripts/affected-tests.mjs pr` verde.
2. APK local (`scripts/mobile-build.mjs`, build em D:, ver a memória de QA mobile)
   num aparelho real, com o backend local:
   - App **fechado** (removido dos recentes): outra conta manda DM → a notificação tem
     o botão Responder → responder → a mensagem aparece no desktop da outra conta → a
     notificação some → abrir o app: a conversa não aparece como não lida.
   - Mesmo teste em **grupo** e em **menção em canal**. No canal, a resposta aparece
     citando a mensagem.
   - App **em segundo plano** e app **aberto** em outra tela: mesmo resultado.
   - Canal com **modo lento**: responder duas vezes seguidas → a segunda mostra o
     aviso de modo lento → tocar no aviso abre o canal.
   - **Sem rede** (modo avião depois que a notificação chegou): aviso genérico.
   - Toque comum na notificação (fora do botão) continua abrindo a conversa.
   - Pedido de amizade e chamada continuam chegando como antes, sem o botão.
3. APK **antigo** instalado (sem esta versão) recebendo o push novo: a notificação
   aparece e o toque abre a conversa.
