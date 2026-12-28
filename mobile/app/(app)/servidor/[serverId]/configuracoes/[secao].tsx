import { useLocalSearchParams, useRouter } from 'expo-router'
import { ServerSettingsSectionScreen } from '../../../../../src/features/servers/components/settings/ServerSettingsSectionScreen'
import { useGoBack } from '../../../../../src/shared/hooks/useGoBack'

export default function ServerSettingsSectionRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  const { serverId, secao } = useLocalSearchParams<{ serverId: string; secao: string }>()
  return <ServerSettingsSectionScreen serverId={serverId} id={secao} onBack={goBack} />
}
