import { useLocalSearchParams, useRouter } from 'expo-router'
import { ServerSettingsHome } from '../../../../../src/features/servers/components/settings/ServerSettingsHome'
import { useGoBack } from '../../../../../src/shared/hooks/useGoBack'

export default function ServerSettingsRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  const { serverId } = useLocalSearchParams<{ serverId: string }>()
  return <ServerSettingsHome serverId={serverId} onBack={goBack} onOpenSection={(id) => router.push(`/servidor/${serverId}/configuracoes/${id}`)} />
}
