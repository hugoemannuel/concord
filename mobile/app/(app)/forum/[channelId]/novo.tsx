import { useLocalSearchParams, useRouter } from 'expo-router'
import { PostFormScreen } from '../../../../src/features/forum/components/PostFormScreen'
import { topicRoute } from '../../../../src/features/topics/lib/topicRoutes'
import { useGoBack } from '../../../../src/shared/hooks/useGoBack'

export default function NewPostRoute() {
  const router = useRouter()
  const goBack = useGoBack()
  const { channelId, name, serverId } = useLocalSearchParams<{ channelId: string; name?: string; serverId?: string }>()
  return (
    <PostFormScreen
      channelId={channelId}
      forumName={name ?? ''}
      serverId={serverId || undefined}
      // O post abre no lugar do formulário: o voltar cai na lista do fórum.
      onCreated={(post) => router.replace(topicRoute({ id: post.id, name: post.name, serverId: post.server_id, parentId: post.parent_id }) as never)}
      onBack={goBack}
    />
  )
}
