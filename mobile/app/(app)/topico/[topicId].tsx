import { useLocalSearchParams, useRouter } from 'expo-router'
import { useOpenProfile } from '../../../src/features/profile/hooks/useOpenProfile'
import { TopicScreen } from '../../../src/features/topics/components/TopicScreen'
import { useOpenRoom } from '../../../src/features/topics/hooks/useOpenRoom'

export default function TopicRoute() {
  const router = useRouter()
  const { topicId, name, serverId } = useLocalSearchParams<{ topicId: string; name?: string; serverId?: string }>()
  const openProfile = useOpenProfile(serverId || undefined)
  const { openChannel } = useOpenRoom()
  return (
    <TopicScreen
      topicId={topicId}
      name={name}
      serverId={serverId || undefined}
      onOpenProfile={openProfile}
      onOpenChannel={(id, channelName, parentId) => openChannel(serverId ?? '', id, channelName, parentId)}
      onBack={() => router.back()}
    />
  )
}
