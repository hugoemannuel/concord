import { useRouter } from 'expo-router'
import { ConversationRow } from '../../chat/components/ConversationRow'
import { pendingAlerts, unseenFailures, unseenReminders, type AgendaLists } from '../lib/agendaAlerts'
import { useAgendaStore } from '../store/agendaStore'
import type { AgendaTab } from './AgendaScreen'

/** A aba que abre: a do aviso que falta ver ou, sem nenhum, as favoritas. */
function firstTab(lists: AgendaLists): AgendaTab {
  if (unseenReminders(lists.reminders).length > 0) return 'lembretes'
  return unseenFailures(lists.scheduled).length > 0 ? 'agendadas' : 'favoritas'
}

/** Atalho "Favoritas" (com os lembretes e as agendadas) em cima das conversas, com os avisos que faltam ver. */
export function AgendaRow() {
  const router = useRouter()
  const reminders = useAgendaStore((s) => s.reminders)
  const scheduled = useAgendaStore((s) => s.scheduled)
  return (
    <ConversationRow
      title="Favoritas"
      icon="star"
      unread={pendingAlerts({ reminders, scheduled })}
      onPress={() => router.push({ pathname: '/agenda', params: { aba: firstTab({ reminders, scheduled }) } })}
    />
  )
}
