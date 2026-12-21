// Eventos forum:* do WebSocket. Os do canal em si (forum:channel:create/update)
// ficam com os outros canais, em chat/store/wsEvents/channels.
import { useAuthStore } from '../../auth/store/authStore'
import type { ChatWsContext, WsHandler } from '../../chat/store/wsEvents/context'
import { muteDecision } from '../../notifications/lib/notificationMute'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import { useTopicStore } from '../../topics/store/topicStore'
import type { ForumSettings, Post } from '../api/forum'
import { useForumPostsStore } from './forumPostsStore'
import { useForumSettingsStore } from './forumSettingsStore'

const NOT_MENTIONED = { direct: false, role: false, everyone: false }

const bump = (map: Record<string, number>, key: string): Record<string, number> => ({
  ...map,
  [key]: (map[key] ?? 0) + 1
})

/** Post novo é novidade para mim? Não se estou vendo o fórum ou se ele está silenciado. */
function isNews(serverId: string, channelId: string): boolean {
  if (useForumPostsStore.getState().channelId === channelId) return false
  const scope = useNotifySettingsStore.getState().resolve(serverId, channelId)
  return muteDecision(scope, NOT_MENTIONED).unread
}

function countPost(ctx: ChatWsContext, serverId: string, channelId: string): void {
  ctx.set((state) => ({
    unreadByRoom: bump(state.unreadByRoom, `channel:${channelId}`),
    unreadByServer: bump(state.unreadByServer, serverId)
  }))
}

const handlePost: WsHandler = (payload, ctx) => {
  const post = payload.post as Post | undefined
  const channelId = payload.channel_id as string
  const serverId = payload.server_id as string
  if (!post?.id) return
  // Meu, de outra janela: já participo (o servidor só avisa quem entrou depois) e não é novidade.
  const mine = post.owner_id === useAuthStore.getState().user?.id
  useTopicStore.getState().receive(mine ? { ...post, joined: true } : post)
  if (!mine && isNews(serverId, channelId)) countPost(ctx, serverId, channelId)
  useForumPostsStore.getState().postCreated(channelId, post)
}

const handleSettings: WsHandler = (payload) => {
  const settings = payload.settings as ForumSettings | undefined
  if (settings) useForumSettingsStore.getState().receive(settings)
}

export const FORUM_HANDLERS: Record<string, WsHandler> = {
  'forum:post': handlePost,
  'forum:update': handleSettings
}
