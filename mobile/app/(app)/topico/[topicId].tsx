import { useLocalSearchParams, useRouter } from 'expo-router'
import { useOpenProfile } from '../../../src/features/profile/hooks/useOpenProfile'
import { TopicScreen } from '../../../src/features/topics/components/TopicScreen'
import { useOpenRoom } from '../../../src/features/topics/hooks/useOpenRoom'
import { useTopicsStore } from '../../../src/features/topics/store/topicsStore'

export default function TopicRoute() {
  const router = useRouter()
  const { topicId, name, serverId: serverIdParam } = useLocalSearchParams<{ topicId: string; name?: string; serverId?: string }>()
  // A rota pode vir sem o servidor (cartão de um tópico que o app ainda não conhecia).
  const known = useTopicsStore((s) => s.byId[topicId]?.server_id)
  const serverId = known ?? (serverIdParam || undefined)
  const openProfile = useOpenProfile(serverId)
  const { openChannel } = useOpenRoom()
  return (
    <TopicScreen
      topicId={topicId}
      name={name}
      serverId={serverId}
      onOpenProfile={openProfile}
      onOpenChannel={(id, channelName, parentId) => openChannel(serverId ?? '', id, channelName, parentId)}
      onBack={() => router.back()}
    />
  )
}
