import type { WsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { useActiveRoomStore } from '../../chat/store/activeRoomStore'
import { useUnreadStore } from '../../chat/store/unreadStore'
import { muteDecision } from '../../notifications/lib/notificationMute'
import { useNotifySettingsStore } from '../../notifications/store/notifySettingsStore'
import type { Post } from '../api/forum'

interface PostPayload {
  server_id?: string
  channel_id?: string
  post?: Post
}

/** Nenhum post novo é menção: a primeira mensagem, se cita alguém, chega à parte (topic:message). */
const NO_MENTION = { direct: false, role: false, everyone: false }

/**
 * Post novo de outra pessoa num fórum que não está aberto conta como não lida do fórum, como a mensagem de um canal:
 * silenciado (ele ou o servidor) ou em "Só @menções", não.
 */
export function countForumPost(event: WsEvent): void {
  const { server_id, channel_id, post } = (event.payload ?? {}) as PostPayload
  if (event.type !== 'forum:post' || !channel_id || !post) return
  if (post.owner_id === useAuthStore.getState().user?.id) return
  if (useActiveRoomStore.getState().active?.id === channel_id) return
  const scope = useNotifySettingsStore.getState().resolve(server_id ?? null, channel_id)
  if (muteDecision(scope, NO_MENTION).unread) useUnreadStore.getState().add(channel_id, server_id)
}
