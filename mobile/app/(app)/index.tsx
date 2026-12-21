import { useRouter } from 'expo-router'
import { callController } from '../../src/features/call/lib/callRuntime'
import { useOpenProfile } from '../../src/features/profile/hooks/useOpenProfile'
import { HomeScreen } from '../../src/features/servers/components/HomeScreen'
import { useOpenRoom } from '../../src/features/topics/hooks/useOpenRoom'

export default function HomeRoute() {
  const router = useRouter()
  const openProfile = useOpenProfile()
  const { openChannel } = useOpenRoom()
  return (
    <HomeScreen
      onOpenChannel={(channel) => openChannel(channel.server_id, channel.id, channel.name)}
      onOpenConversation={({ id, title, type }) =>
        router.push({ pathname: '/dm/[conversationId]', params: { conversationId: id, name: title, type } })
      }
      onOpenFriends={() => router.push('/amigos')}
      onJoinVoice={(channel) => {
        void callController.joinChannel({ id: channel.id, name: channel.name, serverId: channel.server_id })
        router.push('/chamada')
      }}
      onOpenCall={() => router.push('/chamada')}
      onLeaveCall={() => void callController.leave()}
      onOpenSettings={() => router.push('/configuracoes')}
      onOpenProfile={openProfile}
      onOpenHub={() => router.push('/melhorias')}
    />
  )
}
