import { useLocalSearchParams, useRouter } from 'expo-router'
import { ChannelAgeGate } from '../../../src/features/agegate/components/ChannelAgeGate'
import { VoiceLobby } from '../../../src/features/call/components/VoiceLobby'
import { callController } from '../../../src/features/call/lib/callRuntime'
import { ChatScreen } from '../../../src/features/chat/components/ChatScreen'
import { useOpenProfile } from '../../../src/features/profile/hooks/useOpenProfile'
import { useOpenRoom } from '../../../src/features/topics/hooks/useOpenRoom'

export default function ChannelRoute() {
  const router = useRouter()
  const { channelId, name, serverId } = useLocalSearchParams<{ channelId: string; name?: string; serverId?: string }>()
  const openProfile = useOpenProfile(serverId || undefined)
  const { openChannel } = useOpenRoom()
  const joinVoice = (): void => {
    void callController.joinChannel({ id: channelId, name: name ?? 'canal', serverId: serverId ?? '' })
    router.push('/chamada')
  }
  return (
    <ChannelAgeGate channelId={channelId} serverId={serverId} onBack={() => router.back()}>
      <VoiceLobby channelId={channelId} serverId={serverId} onJoin={joinVoice} />
      <ChatScreen
        variant="channel"
        id={channelId}
        serverId={serverId}
        title={name ?? 'canal'}
        onOpenProfile={openProfile}
        onOpenChannel={(id, channelName, parentId) => openChannel(serverId ?? '', id, channelName, parentId)}
        onBack={() => router.back()}
      />
    </ChannelAgeGate>
  )
}
