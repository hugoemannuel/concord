import { useLocalSearchParams, useRouter } from 'expo-router'
import { RoleEditorScreen } from '../../../../../../src/features/servers/components/roles/RoleEditorScreen'
import { useGoBack } from '../../../../../../src/shared/hooks/useGoBack'

export default function RoleEditorRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  const { serverId, roleId } = useLocalSearchParams<{ serverId: string; roleId: string }>()
  return <RoleEditorScreen serverId={serverId} roleId={roleId} onBack={goBack} />
}
