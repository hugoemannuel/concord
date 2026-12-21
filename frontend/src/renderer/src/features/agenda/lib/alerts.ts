import type { AppNotification } from '../../notifications/lib/notifications'
import type { ChosenStatus } from '../../friends/lib/presenceStatus'
import { messagePreview } from '../../chat/lib/polls'
import type { MessageReminder, ScheduledMessage } from '../api/agenda'
import { failText } from './agendaText'

// Os avisos da agenda: lembrete que chegou na hora e mensagem agendada que não
// saiu. Ficam pendentes até a pessoa ver; em Não perturbe esperam.

export const REMINDERS_PATH = '/favoritas/lembretes'
export const SCHEDULED_PATH = '/favoritas/agendadas'

/** Rota que abre a mensagem do lembrete (e dá o aviso por visto). */
export const reminderPath = (id: string): string => `/lembrete/${id}`

export const unseenReminders = (list: MessageReminder[]): MessageReminder[] =>
  list.filter((r) => r.fired_at && !r.seen_at)

export const unseenFailures = (list: ScheduledMessage[]): ScheduledMessage[] =>
  list.filter((m) => m.status === 'failed' && !m.seen_at)

/** Avisos que faltam ver: o número no atalho Favoritas. */
export function pendingAlerts(state: { reminders: MessageReminder[]; scheduled: ScheduledMessage[] }): number {
  return unseenReminders(state.reminders).length + unseenFailures(state.scheduled).length
}

/** Para onde o atalho Favoritas leva: a aba do aviso que falta ver, se houver. */
export function alertsPath(state: { reminders: MessageReminder[]; scheduled: ScheduledMessage[] }): string {
  if (unseenReminders(state.reminders).length > 0) return REMINDERS_PATH
  return unseenFailures(state.scheduled).length > 0 ? SCHEDULED_PATH : '/favoritas'
}

export interface AgendaAlert {
  /** O mesmo aviso não aparece duas vezes na mesma sessão. */
  key: string
  notification: AppNotification
}

function reminderBody(r: MessageReminder): string {
  if (r.state === 'deleted') return 'A mensagem que você pediu para lembrar foi apagada.'
  if (r.state === 'no_access' || !r.message) {
    return 'Você não tem mais acesso à mensagem que pediu para lembrar.'
  }
  const author = r.message.author?.display_name || r.message.author?.username || 'Alguém'
  return `${author}: ${messagePreview(r.message)}`
}

const reminderAlert = (r: MessageReminder): AgendaAlert => ({
  key: `${r.id}@${r.fired_at}`,
  notification: { kind: 'mention', title: 'Lembrete', body: reminderBody(r), route: reminderPath(r.id) }
})

const failureAlert = (m: ScheduledMessage): AgendaAlert => ({
  key: `${m.id}@${m.send_at}`,
  notification: {
    kind: 'mention',
    title: 'Sua mensagem agendada não foi enviada',
    body: failText(m.fail_reason),
    route: SCHEDULED_PATH
  }
})

/** Acima disso, um aviso só com a contagem. */
const MAX_AT_ONCE = 3

/** Um aviso no lugar de muitos; só com falhas, fala delas e abre as agendadas. */
function summary(alerts: AgendaAlert[]): AgendaAlert {
  const onlyFailures = alerts.every((a) => a.notification.route === SCHEDULED_PATH)
  return {
    key: alerts.map((a) => a.key).join(),
    notification: {
      kind: 'mention',
      title: onlyFailures ? 'Mensagens agendadas' : 'Lembretes',
      body: onlyFailures
        ? `${alerts.length} mensagens não foram enviadas.`
        : `Você tem ${alerts.length} avisos para ver.`,
      route: onlyFailures ? SCHEDULED_PATH : REMINDERS_PATH
    }
  }
}

/**
 * Os avisos a mostrar agora e as chaves que passam a contar como mostradas. Em
 * Não perturbe não mostra nada e não gasta a vez: ao sair dele, aparecem.
 */
export function alertsToShow(
  state: { reminders: MessageReminder[]; scheduled: ScheduledMessage[] },
  status: ChosenStatus | undefined,
  shown: ReadonlySet<string>
): { alerts: AgendaAlert[]; keys: string[] } {
  if (status === 'dnd') return { alerts: [], keys: [] }
  const fresh = [
    ...unseenReminders(state.reminders).map(reminderAlert),
    ...unseenFailures(state.scheduled).map(failureAlert)
  ].filter((a) => !shown.has(a.key))
  return {
    alerts: fresh.length > MAX_AT_ONCE ? [summary(fresh)] : fresh,
    keys: fresh.map((a) => a.key)
  }
}
