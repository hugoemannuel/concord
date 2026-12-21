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

/** Abre o resultado: vai à sala (se não é a da tela), pede o pulo até a mensagem e, no celular, fecha a busca. */
export function openSearchResult(
  scope: SearchScope,
  r: SearchResult,
  on: {
    pathname: string
    navigate: (path: string) => void
    requestJump: (room: string, messageId: string) => void
    close?: () => void
  }
): void {
  const target = searchTarget(scope, r)
  if (!target) return
  if (target.path && target.path !== on.pathname) on.navigate(target.path)
  on.requestJump(target.room, r.id)
  on.close?.()
}
