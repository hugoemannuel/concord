import { useLocalSearchParams, useRouter } from 'expo-router'
import { OrganizeChannelsScreen } from '../../../../src/features/servers/components/organize/OrganizeChannelsScreen'

export default function OrganizeChannelsRoute() {
  const router = useRouter()
  const { serverId } = useLocalSearchParams<{ serverId: string }>()
  return <OrganizeChannelsScreen serverId={serverId} onBack={() => router.back()} />
}
