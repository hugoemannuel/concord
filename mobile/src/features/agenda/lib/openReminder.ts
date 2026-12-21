import { useSearchStore } from '../../search/store/searchStore'
import { routeForNotification } from '../../notifications/lib/notificationRoute'
import { findServerChannel, isTopicNotification, openTopicFromNotification } from '../../topics/lib/openFromNotification'
import { seeReminders, type MessageReminder } from '../api/agenda'
import { reminderData } from './agendaAlerts'

const text = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null)

/** A sala do aviso (`channel:<id>` ou `conversation:<id>`). */
function roomOf(data: Record<string, unknown>): string | null {
  const channel = text(data.channel_id)
  if (channel) return `channel:${channel}`
  const conversation = text(data.conversation_id)
  return conversation && `conversation:${conversation}`
}

/** Tocaram no aviso de um lembrete: conta como visto e a sala que vai abrir pula até a mensagem. */
export function prepareReminderTap(data: Record<string, unknown> | undefined): void {
  if (data?.type !== 'reminder') return
  const id = text(data.reminder_id)
  if (id) seeReminders([id]).catch(() => undefined)
  const room = roomOf(data)
  const messageId = text(data.message_id)
  if (room && messageId) useSearchStore.getState().requestJump(room, messageId)
}

type Push = (route: { pathname: string; params?: Record<string, string> }) => void

/** Abre a mensagem de um lembrete da lista, pelo mesmo caminho do toque na notificação. */
export async function openReminder(reminder: MessageReminder, push: Push): Promise<void> {
  const data = reminderData(reminder)
  prepareReminderTap(data)
  // A lista está na frente: o tópico sempre abre com o canal dele embaixo.
  if (isTopicNotification(data)) return openTopicFromNotification(data, { push, front: () => undefined, findChannel: findServerChannel })
  const route = routeForNotification(data)
  if (route) push(route)
}
