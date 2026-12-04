import { useLocalSearchParams, useRouter } from 'expo-router'
import { RoleEditorScreen } from '../../../../../../src/features/servers/components/roles/RoleEditorScreen'

export default function RoleEditorRoute() {
  const router = useRouter()
  const { serverId, roleId } = useLocalSearchParams<{ serverId: string; roleId: string }>()
  return <RoleEditorScreen serverId={serverId} roleId={roleId} onBack={() => router.back()} />
}
