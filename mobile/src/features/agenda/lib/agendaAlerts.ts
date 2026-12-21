import type { ChosenStatus } from '../../friends/lib/presenceStatus'
import { messagePreview } from '../../chat/lib/messagePreview'
import type { InAppNotification } from '../../notifications/lib/inAppNotification'
import { friendName, type Nicknames } from '../../personalNotes/lib/friendNames'
import type { MessageOrigin, MessageReminder, ScheduledMessage } from '../api/agenda'
import { failText } from './agendaText'

// Porte de lib/alerts do desktop: o lembrete que chegou na hora e a mensagem agendada que não saiu. Ficam
// pendentes até a pessoa ver; em Não perturbe esperam.

export interface AgendaLists {
  reminders: MessageReminder[]
  scheduled: ScheduledMessage[]
}

export const unseenReminders = (list: MessageReminder[]): MessageReminder[] => list.filter((r) => r.fired_at && !r.seen_at)
export const unseenFailures = (list: ScheduledMessage[]): ScheduledMessage[] => list.filter((m) => m.status === 'failed' && !m.seen_at)
export const pendingAlerts = (s: AgendaLists): number => unseenReminders(s.reminders).length + unseenFailures(s.scheduled).length

/** Nome da sala: "#geral · Salinha", a pessoa (pelo apelido que dei a ela) ou o grupo. */
export function originTitle(inChannel: boolean, origin: MessageOrigin, nicknames?: Nicknames): string {
  if (inChannel) return `#${origin.channel_name ?? ''}${origin.server_name ? ` · ${origin.server_name}` : ''}`
  if (origin.conversation_type === 'group') return origin.conversation_name || 'Grupo'
  return origin.dm_user ? friendName(origin.dm_user, nicknames, 'Mensagem direta') : 'Mensagem direta'
}

/** Em DM e grupo o autor aparece pelo apelido de amigo; em canal, pelo nome de sempre. */
export function reminderBody(r: MessageReminder, nicknames?: Nicknames): string {
  if (r.state === 'deleted') return 'A mensagem que você pediu para lembrar foi apagada.'
  if (r.state === 'no_access' || !r.message) return 'Você não tem mais acesso à mensagem que pediu para lembrar.'
  const author = r.message.author ? friendName(r.message.author, r.message.channel_id ? undefined : nicknames, 'Alguém') : 'Alguém'
  return `${author}: ${messagePreview(r.message)}`
}

/** Os mesmos campos do push do servidor (backend/internal/agenda): o toque usa a mesma rota. */
export function reminderData(r: MessageReminder): Record<string, unknown> {
  const data: Record<string, unknown> = { type: 'reminder', reminder_id: r.id }
  const { message, origin } = r
  if (r.state !== 'ok' || !message || !origin) return data
  if (message.channel_id) {
    const channel = { ...data, message_id: message.id, channel_id: message.channel_id, server_id: origin.server_id, name: origin.channel_name }
    return origin.topic_parent_id ? { ...channel, parent_id: origin.topic_parent_id } : channel
  }
  return {
    ...data,
    message_id: message.id,
    conversation_id: message.conversation_id,
    conversation_type: origin.conversation_type,
    name: originTitle(false, origin)
  }
}

export interface AgendaAlert {
  key: string
  notification: InAppNotification
}

/** Os avisos ainda não mostrados nesta sessão. Em Não perturbe, nenhum: eles esperam. */
export function alertsToShow(lists: AgendaLists, status: ChosenStatus | undefined, shown: ReadonlySet<string>): AgendaAlert[] {
  if (status === 'dnd') return []
  return [
    ...unseenReminders(lists.reminders).map((r) => ({
      key: `${r.id}@${r.fired_at}`,
      notification: { title: 'Lembrete', body: reminderBody(r), data: { ...reminderData(r), in_app: true } }
    })),
    ...unseenFailures(lists.scheduled).map((m) => ({
      key: `${m.id}@${m.send_at}`,
      notification: { title: 'Sua mensagem agendada não foi enviada', body: failText(m.fail_reason), data: { type: 'scheduled_failed', in_app: true } }
    }))
  ].filter((a) => !shown.has(a.key))
}
