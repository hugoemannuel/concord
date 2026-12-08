import * as Notifications from 'expo-notifications'
import { markConversationRead } from '../../chat/api/conversations'
import { sendChannelMessage, sendConversationMessage } from '../../chat/api/messages'
import { MESSAGES_CHANNEL } from './channels'
import { failureText, REPLY_TEXTS, replyTarget, type QuickReplyInput, type ReplyTarget } from './quickReply'

// Envia a resposta digitada na notificação: POST da mensagem, lida na DM/grupo e fecha
// a notificação. Falhou: um aviso que, tocado, abre a conversa (o texto se perde).

export interface QuickReplyDeps {
  sendConversation(id: string, text: string): Promise<{ id: string }>
  sendChannel(id: string, text: string, replyToId?: string): Promise<unknown>
  markRead(conversationId: string, messageId: string): Promise<void>
  dismiss(identifier: string): Promise<void>
  presentFailure(body: string, data: Record<string, unknown>): Promise<void>
}

const defaultDeps: QuickReplyDeps = {
  sendConversation: (id, text) => sendConversationMessage(id, text),
  sendChannel: (id, text, replyToId) => sendChannelMessage(id, text, { replyToId }),
  markRead: (conversationId, messageId) => markConversationRead(conversationId, messageId),
  dismiss: (identifier) => Notifications.dismissNotificationAsync(identifier),
  presentFailure: async (body, data) => {
    // in_app: com o app aberto o handler só mostra o aviso do próprio app.
    await Notifications.scheduleNotificationAsync({
      content: { title: REPLY_TEXTS.failureTitle, body, data: { ...data, in_app: true } },
      trigger: { channelId: MESSAGES_CHANNEL }
    })
  }
}

/** Respostas já tratadas: a tarefa e o listener podem receber a mesma (app vivo em segundo plano). */
const handled = new Set<string>()

async function deliver(target: ReplyTarget, text: string, deps: QuickReplyDeps): Promise<void> {
  if (target.kind === 'channel') {
    await deps.sendChannel(target.id, text, target.replyToId)
    return
  }
  const sent = await deps.sendConversation(target.id, text)
  await deps.markRead(target.id, sent.id).catch(() => {})
}

/** Não deu nem para tentar (sem sessão): avisa e fecha, senão o "enviando" fica girando. */
export async function abandonQuickReply(input: QuickReplyInput, deps: QuickReplyDeps = defaultDeps): Promise<void> {
  await deps.presentFailure(REPLY_TEXTS.failureBody, input.data).catch(() => {})
  await deps.dismiss(input.identifier).catch(() => {})
}

export async function sendQuickReply(input: QuickReplyInput, deps: QuickReplyDeps = defaultDeps): Promise<'sent' | 'failed' | 'skipped'> {
  const target = replyTarget(input.data)
  const text = input.text.trim()
  const key = `${input.identifier}\n${text}`
  if (handled.has(key)) return 'skipped'
  handled.add(key)
  if (!target || !text) {
    await deps.dismiss(input.identifier).catch(() => {})
    return 'skipped'
  }
  try {
    await deliver(target, text, deps)
    return 'sent'
  } catch (err) {
    await deps.presentFailure(failureText(err), input.data).catch(() => {})
    return 'failed'
  } finally {
    await deps.dismiss(input.identifier).catch(() => {})
  }
}
