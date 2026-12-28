import { useLocalSearchParams, useRouter } from 'expo-router'
import { ChannelAgeGate } from '../../../../src/features/agegate/components/ChannelAgeGate'
import { ForumScreen } from '../../../../src/features/forum/components/ForumScreen'
import { useOpenRoom } from '../../../../src/features/topics/hooks/useOpenRoom'
import { useGoBack } from '../../../../src/shared/hooks/useGoBack'

export default function ForumRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  const { channelId, name, serverId } = useLocalSearchParams<{ channelId: string; name?: string; serverId?: string }>()
  const { openChannel } = useOpenRoom()
  return (
    <ChannelAgeGate channelId={channelId} serverId={serverId || undefined} onBack={goBack}>
      <ForumScreen
        channelId={channelId}
        name={name ?? 'fórum'}
        serverId={serverId || undefined}
        onOpenPost={(post) => openChannel(post.server_id, post.id, post.name, post.parent_id)}
        onNewPost={() => router.push({ pathname: '/forum/[channelId]/novo', params: { channelId, name: name ?? '', serverId: serverId ?? '' } })}
        onBack={goBack}
      />
    </ChannelAgeGate>
  )
}
