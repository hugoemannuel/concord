import * as Notifications from 'expo-notifications'
import * as TaskManager from 'expo-task-manager'
import { parseReplyResponse, type QuickReplyInput } from './quickReply'
import { abandonQuickReply, sendQuickReply } from './quickReplySend'
import { ensureTaskSession } from './taskSession'

// Tarefa que o expo-notifications roda quando o Responder é tocado com o app fora da
// frente (ADR 0091). Precisa ser definida no escopo global do bundle: mobile/index.ts a
// importa antes do expo-router, porque com o app fechado nenhuma tela monta.

export const QUICK_REPLY_TASK = 'salinha-quick-reply'

interface TaskDeps {
  ensureSession(): Promise<boolean>
  send(input: QuickReplyInput): Promise<unknown>
  abandon(input: QuickReplyInput): Promise<void>
}

const defaultDeps: TaskDeps = { ensureSession: ensureTaskSession, send: sendQuickReply, abandon: abandonQuickReply }

export async function runQuickReplyTask(raw: unknown, deps: TaskDeps = defaultDeps): Promise<void> {
  // Push só de dados que chega também acorda a tarefa: só a resposta interessa.
  const input = parseReplyResponse(raw)
  if (!input) return
  const signedIn = await deps.ensureSession().catch(() => false)
  if (!signedIn) return deps.abandon(input)
  await deps.send(input)
}

TaskManager.defineTask(QUICK_REPLY_TASK, async ({ data }) => {
  // O envio já mostra o aviso de falha; aqui só não deixa o erro escapar da tarefa.
  await runQuickReplyTask(data).catch(() => {})
})

export async function registerQuickReplyTask(): Promise<void> {
  await Notifications.registerTaskAsync(QUICK_REPLY_TASK)
}
