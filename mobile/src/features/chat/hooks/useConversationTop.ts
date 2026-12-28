import { createElement, type ReactNode } from 'react'
import { usePresenceOf } from '../../friends/hooks/usePresenceOf'
import { STATUS_LABEL } from '../../friends/lib/presenceStatus'
import { ConversationAvatar } from '../components/ConversationAvatar'
import { useConversationsStore } from '../store/conversationsStore'

/** O que o topo da conversa mostra além do nome: na DM, a foto com o status e o @; no grupo, o ícone dele. */
export function useConversationTop(conversationId: string | null, title: string): { avatar?: ReactNode; subtitle?: string } {
  const summary = useConversationsStore((s) => (conversationId ? s.conversations.find((c) => c.id === conversationId) : undefined))
  const peer = summary?.type === 'dm' ? summary.other_user : undefined
  const statusOf = usePresenceOf(peer ? [peer.id] : [])
  if (summary?.type === 'group') return { avatar: createElement(ConversationAvatar, { name: title, uri: summary.icon_url }) }
  if (!peer) return {}
  const status = statusOf(peer.id)
  return {
    avatar: createElement(ConversationAvatar, { name: title, uri: peer.avatar_url, decorationUrl: peer.avatar_decoration_url, status }),
    subtitle: `@${peer.username} · ${STATUS_LABEL[status]}`
  }
}
