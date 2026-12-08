// Entrada do app. A tarefa do Responder na notificação (ADR 0091) é definida antes do
// expo-router: com o app fechado, o JS sobe só para rodá-la e nenhuma tela monta.
import './src/features/notifications/lib/quickReplyTask'
import 'expo-router/entry'
