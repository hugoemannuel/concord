# 0091. Resposta pela notificação no Android: push só de dados + expo-task-manager

- Status: aceito
- Data: 2026-12-08

## Contexto

Queremos que o app Android responda uma mensagem pela própria notificação, como no
WhatsApp: botão "Responder", caixa de texto na notificação, envio sem abrir o app,
inclusive com o app fechado. Vale para DM, grupo e menção em canal.

Hoje o backend manda o push pelo FCM com um bloco `notification`
(`backend/internal/platform/fcm/client.go`). Com o app em segundo plano ou fechado,
quem desenha esse push é o próprio Android, e assim não dá para pôr botão nem caixa
de texto. O `expo-notifications` (58.1.7, já no projeto) sabe desenhar a notificação
com uma ação `textInput` (categoria) e entregar o texto digitado (`userText`). Só que
ele precisa receber um push **só de dados** para desenhar a notificação ele mesmo, e
precisa do `expo-task-manager` para rodar JS quando o botão é tocado com o app fora da
frente. Conferido no código instalado: `ExpoHandlingDelegate.handleNotificationResponse`
chama `runTaskManagerTasks` para ação que não abre o app, e
`RemoteNotificationContent` lê do `data` os campos `title`, `message`, `body` (JSON),
`categoryId`, `channelId` e `tag`.

## Opções consideradas

1. **`expo-notifications` + `expo-task-manager` + push só de dados.** Tudo em TS, segue
   o que o app já faz. Custo: uma dependência nova (do próprio Expo, versão casada com
   o SDK 58) e a mudança no formato do push de mensagem.
2. **Módulo nativo em Kotlin (config plugin) com `RemoteInput` e um receiver.** É o mais
   robusto com o app fechado, mas traz código nativo que o repo não tem, e o token do
   secure-store teria que ser lido no nativo.
3. **"Responder" abre o app e envia de lá.** Sem dependência nova, mas o app abre na
   frente, que é justamente o que o recurso quer evitar.

## Decisão

Opção 1. Adicionamos `expo-task-manager` (`npx expo install expo-task-manager`, versão
do SDK 58) em `mobile/package.json`. Só o push de **mensagem** (`dm` e `mention`) vira
só de dados. Pedido de amizade e convite de chamada continuam com o bloco
`notification`, porque não têm resposta e não há motivo para mexer no que funciona.

## Consequências

- O push de mensagem passa a depender do app para ser desenhado. O `expo-notifications`
  faz isso no `FirebaseMessagingService` dele, que roda mesmo com o app fechado (mas não
  depois de "Forçar parada", igual a hoje). Em fabricantes com economia de bateria
  agressiva, a entrega de push só de dados pode ser menos confiável que a de push com
  `notification`. Mitigação: prioridade `HIGH`, que já usamos, e teste em aparelho
  real antes do merge.
- APKs antigos continuam mostrando o push (mesmo `expo-notifications`). O `data` da
  rota vai dentro de `body` em JSON, que vira o `content.data` que o app já lê, então o
  toque continua abrindo a conversa. Nos APKs antigos só não aparece o botão
  "Responder", porque eles não registram a categoria.
- A tarefa em segundo plano tem pouco tempo de vida: o envio é um POST HTTP direto, sem
  WebSocket.
- Se o teste com o app fechado se mostrar instável, a opção 2 é o plano B, e este ADR
  vira "substituído".
