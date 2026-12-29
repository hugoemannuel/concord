import { useLocalSearchParams } from 'expo-router'
import { OrganizeChannelsScreen } from '../../../../src/features/servers/components/organize/OrganizeChannelsScreen'
import { useGoBack } from '../../../../src/shared/hooks/useGoBack'

export default function OrganizeChannelsRoute() {
  const { serverId } = useLocalSearchParams<{ serverId: string }>()
  return <OrganizeChannelsScreen serverId={serverId} onBack={useGoBack()} />
}
