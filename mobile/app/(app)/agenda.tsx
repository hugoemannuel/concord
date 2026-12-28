import { useLocalSearchParams, useRouter } from 'expo-router'
import { AgendaScreen, type AgendaTab } from '../../src/features/agenda/components/AgendaScreen'
import { openReminder } from '../../src/features/agenda/lib/openReminder'

export default function AgendaRoute() {
  const router = useRouter()
  const { aba } = useLocalSearchParams<{ aba?: AgendaTab }>()
  return (
    <AgendaScreen
      initialTab={aba === 'agendadas' || aba === 'favoritas' ? aba : 'lembretes'}
      onBack={() => router.back()}
      onOpenReminder={(reminder) => void openReminder(reminder, (route) => router.push(route as never))}
    />
  )
}
