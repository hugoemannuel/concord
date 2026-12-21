import { useSearchStore } from '../../search/store/searchStore'
import { seeReminders } from '../api/agenda'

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
