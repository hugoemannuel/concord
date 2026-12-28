import { useLocalSearchParams } from 'expo-router'
import { AdminPanel } from '../../../src/features/admin/components/AdminPanel'
import { TeamPage } from '../../../src/features/team/components/TeamPage'

// Painel do time (ADR 0097): quem não é do time recebe 404 em tudo.
export default function AdminRoute() {
  const { aba } = useLocalSearchParams<{ aba?: string }>()
  return (
    <TeamPage title="Painel do time">
      <AdminPanel initialTab={aba} />
    </TeamPage>
  )
}
