import { useLocalSearchParams, useRouter } from 'expo-router'
import { ChannelAgeGate } from '../../../src/features/agegate/components/ChannelAgeGate'
import { ChatScreen } from '../../../src/features/chat/components/ChatScreen'
import { useOpenProfile } from '../../../src/features/profile/hooks/useOpenProfile'
import { useOpenRoom } from '../../../src/features/topics/hooks/useOpenRoom'
import { useGoBack } from '../../../src/shared/hooks/useGoBack'

export default function ChannelRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  const { channelId, name, serverId } = useLocalSearchParams<{ channelId: string; name?: string; serverId?: string }>()
  const openProfile = useOpenProfile(serverId || undefined)
  const { openChannel } = useOpenRoom()
  return (
    <ChannelAgeGate channelId={channelId} serverId={serverId} onBack={goBack}>
      <ChatScreen
        variant="channel"
        id={channelId}
        serverId={serverId}
        title={name ?? 'canal'}
        onOpenProfile={openProfile}
        onOpenChannel={(id, channelName, parentId) => openChannel(serverId ?? '', id, channelName, parentId)}
        onBack={goBack}
      />
    </ChannelAgeGate>
  )
}
