import { useLocalSearchParams, useRouter } from 'expo-router'
import { PermissionsScreen } from '../../../../../../src/features/servers/components/overwrites/PermissionsScreen'
import { useGoBack } from '../../../../../../src/shared/hooks/useGoBack'

export default function PermissionsRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  const { serverId, alvo, id } = useLocalSearchParams<{ serverId: string; alvo: string; id: string }>()
  return <PermissionsScreen serverId={serverId} target={alvo} id={id} onBack={goBack} />
}
