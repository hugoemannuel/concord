import { channelPath, topicPath } from '../../topics/lib/topicRoute'
import type { SearchResult, SearchScope } from '../api/search'

/** Para onde o clique num resultado da busca leva: a rota (se não é a tela de agora) e a sala do pulo. */
export function searchTarget(
  scope: SearchScope,
  r: SearchResult
): { path?: string; room: string } | null {
  if (scope.kind === 'server' && r.channel_id) {
    const path = r.topic_parent_id
      ? topicPath({ server_id: scope.id, parent_id: r.topic_parent_id, id: r.channel_id })
      : channelPath(scope.id, r.channel_id)
    return { path, room: `channel:${r.channel_id}` }
  }
  return r.conversation_id ? { room: `conversation:${r.conversation_id}` } : null
}
