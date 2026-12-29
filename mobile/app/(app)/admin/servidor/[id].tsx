import { useLocalSearchParams } from 'expo-router'
import { ServerDetail } from '../../../../src/features/admin/components/servers/ServerDetail'
import { TeamPage } from '../../../../src/features/team/components/TeamPage'

export default function AdminServerRoute() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return (
    <TeamPage title="Servidor">
      <ServerDetail id={id} />
    </TeamPage>
  )
}
