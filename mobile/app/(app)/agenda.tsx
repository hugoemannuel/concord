import { useLocalSearchParams, useRouter } from 'expo-router'
import { AgendaScreen } from '../../src/features/agenda/components/AgendaScreen'
import type { MessageReminder } from '../../src/features/agenda/api/agenda'
import { reminderData } from '../../src/features/agenda/lib/agendaAlerts'
import { prepareReminderTap } from '../../src/features/agenda/lib/openReminder'
import { routeForNotification } from '../../src/features/notifications/lib/notificationRoute'

export default function AgendaRoute() {
  const router = useRouter()
  const { aba } = useLocalSearchParams<{ aba?: string }>()
  // O mesmo caminho do toque na notificação: abre a sala e pula até a mensagem.
  const openReminder = (reminder: MessageReminder) => {
    const data = reminderData(reminder)
    prepareReminderTap(data)
    const route = routeForNotification(data)
    if (route) router.push(route as never)
  }
  return <AgendaScreen initialTab={aba === 'agendadas' ? 'agendadas' : 'lembretes'} onBack={() => router.back()} onOpenReminder={openReminder} />
}
