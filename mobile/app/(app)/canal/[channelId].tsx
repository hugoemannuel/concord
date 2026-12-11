import { useLocalSearchParams, useRouter } from 'expo-router'
import { ChatScreen } from '../../../src/features/chat/components/ChatScreen'
import { useOpenProfile } from '../../../src/features/profile/hooks/useOpenProfile'

export default function ChannelRoute() {
  const router = useRouter()
  const { channelId, name, serverId } = useLocalSearchParams<{ channelId: string; name?: string; serverId?: string }>()
  const openProfile = useOpenProfile(serverId || undefined)
  return (
    <ChatScreen
      variant="channel"
      id={channelId}
      serverId={serverId}
      title={name ?? 'canal'}
      onOpenProfile={openProfile}
      onOpenChannel={(id, channelName) => router.push({ pathname: '/canal/[channelId]', params: { channelId: id, name: channelName, serverId: serverId ?? '' } })}
      onBack={() => router.back()}
    />
  )
}
