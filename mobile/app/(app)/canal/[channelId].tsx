import { useLocalSearchParams, useRouter } from 'expo-router'
import { ChatScreen } from '../../../src/features/chat/components/ChatScreen'
import { useOpenProfile } from '../../../src/features/profile/hooks/useOpenProfile'
import { useOpenRoom } from '../../../src/features/topics/hooks/useOpenRoom'

export default function ChannelRoute() {
  const router = useRouter()
  const { channelId, name, serverId } = useLocalSearchParams<{ channelId: string; name?: string; serverId?: string }>()
  const openProfile = useOpenProfile(serverId || undefined)
  const { openChannel } = useOpenRoom()
  return (
    <ChatScreen
      variant="channel"
      id={channelId}
      serverId={serverId}
      title={name ?? 'canal'}
      onOpenProfile={openProfile}
      onOpenChannel={(id, channelName, parentId) => openChannel(serverId ?? '', id, channelName, parentId)}
      onBack={() => router.back()}
    />
  )
}
