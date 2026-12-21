import { useLocalSearchParams, useRouter } from 'expo-router'
import { AgendaScreen } from '../../src/features/agenda/components/AgendaScreen'
import { openReminder } from '../../src/features/agenda/lib/openReminder'

export default function AgendaRoute() {
  const router = useRouter()
  const { aba } = useLocalSearchParams<{ aba?: string }>()
  return (
    <AgendaScreen
      initialTab={aba === 'agendadas' ? 'agendadas' : 'lembretes'}
      onBack={() => router.back()}
      onOpenReminder={(reminder) => void openReminder(reminder, (route) => router.push(route as never))}
    />
  )
}
