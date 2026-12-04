import { useLocalSearchParams, useRouter } from 'expo-router'
import { PermissionsScreen } from '../../../../../../src/features/servers/components/overwrites/PermissionsScreen'

export default function PermissionsRoute() {
  const router = useRouter()
  const { serverId, alvo, id } = useLocalSearchParams<{ serverId: string; alvo: string; id: string }>()
  return <PermissionsScreen serverId={serverId} target={alvo} id={id} onBack={() => router.back()} />
}
