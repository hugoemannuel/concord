import { useLocalSearchParams, useRouter } from 'expo-router'
import { ChannelAgeGate } from '../../../src/features/agegate/components/ChannelAgeGate'
import { useOpenProfile } from '../../../src/features/profile/hooks/useOpenProfile'
import { TopicScreen } from '../../../src/features/topics/components/TopicScreen'
import { useOpenRoom } from '../../../src/features/topics/hooks/useOpenRoom'
import { useTopicsStore } from '../../../src/features/topics/store/topicsStore'

export default function TopicRoute() {
  const router = useRouter()
  const { topicId, name, serverId: serverIdParam, parentId: parentIdParam } = useLocalSearchParams<{ topicId: string; name?: string; serverId?: string; parentId?: string }>()
  // A rota pode vir sem o servidor (cartão de um tópico que o app ainda não conhecia).
  const known = useTopicsStore((s) => s.byId[topicId]?.server_id)
  // O canal pai é quem diz se o tópico é 18+.
  const parentId = useTopicsStore((s) => s.byId[topicId]?.parent_id) ?? parentIdParam ?? ''
  const serverId = known ?? (serverIdParam || undefined)
  const openProfile = useOpenProfile(serverId)
  const { openChannel } = useOpenRoom()
  return (
    <ChannelAgeGate channelId={parentId} serverId={serverId} onBack={() => router.back()}>
      <TopicScreen
        topicId={topicId}
        name={name}
        serverId={serverId}
        onOpenProfile={openProfile}
        onOpenChannel={(id, channelName, parent) => openChannel(serverId ?? '', id, channelName, parent)}
        onBack={() => router.back()}
      />
    </ChannelAgeGate>
  )
}
