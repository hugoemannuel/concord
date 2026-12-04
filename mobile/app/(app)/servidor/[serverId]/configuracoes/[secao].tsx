import { useLocalSearchParams, useRouter } from 'expo-router'
import { ServerSettingsSectionScreen } from '../../../../../src/features/servers/components/settings/ServerSettingsSectionScreen'

export default function ServerSettingsSectionRoute() {
  const router = useRouter()
  const { serverId, secao } = useLocalSearchParams<{ serverId: string; secao: string }>()
  return <ServerSettingsSectionScreen serverId={serverId} id={secao} onBack={() => router.back()} />
}
