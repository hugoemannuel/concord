import { useLocalSearchParams } from 'expo-router'
import { AccountDetail } from '../../../../src/features/admin/components/users/AccountDetail'
import { TeamPage } from '../../../../src/features/team/components/TeamPage'

export default function AdminAccountRoute() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return (
    <TeamPage title="Conta">
      <AccountDetail id={id} />
    </TeamPage>
  )
}
