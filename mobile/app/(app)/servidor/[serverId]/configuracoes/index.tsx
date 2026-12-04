import { useLocalSearchParams, useRouter } from 'expo-router'
import { ServerSettingsHome } from '../../../../../src/features/servers/components/settings/ServerSettingsHome'

export default function ServerSettingsRoute() {
  const router = useRouter()
  const { serverId } = useLocalSearchParams<{ serverId: string }>()
  return <ServerSettingsHome serverId={serverId} onBack={() => router.back()} onOpenSection={(id) => router.push(`/servidor/${serverId}/configuracoes/${id}`)} />
}
