import { useRouter } from 'expo-router'
import { ConversationRow } from '../../chat/components/ConversationRow'
import { pendingAlerts, unseenFailures, unseenReminders } from '../lib/agendaAlerts'
import { useAgendaStore } from '../store/agendaStore'

/** Atalho "Lembretes e agendadas" em cima das conversas, com os avisos que faltam ver. */
export function AgendaRow() {
  const router = useRouter()
  const reminders = useAgendaStore((s) => s.reminders)
  const scheduled = useAgendaStore((s) => s.scheduled)
  const onlyFailures = unseenReminders(reminders).length === 0 && unseenFailures(scheduled).length > 0
  return (
    <ConversationRow
      title="Lembretes e agendadas"
      icon="time"
      unread={pendingAlerts({ reminders, scheduled })}
      onPress={() => router.push(onlyFailures ? { pathname: '/agenda', params: { aba: 'agendadas' } } : '/agenda')}
    />
  )
}
