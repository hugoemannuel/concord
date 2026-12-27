import type { Nicknames } from '../../personalNotes/lib/friendNames'
import type { ConversationSummary } from '../api/conversations'
import type { Message } from '../api/messages'
import { conversationTitle, sortConversations } from './conversationList'

/** O chat aberto agora (canal ou conversa); null = nenhum. */
export interface ActiveRoom {
  kind: 'channel' | 'conversation'
  id: string
}

/** Conta como não lida: mensagem de outra pessoa num chat que não está aberto. */
export function shouldCountUnread(message: Message, myId: string | undefined, active: ActiveRoom | null): boolean {
  if (message.author_id === myId) return false
  if (!active) return true
  const id = active.kind === 'channel' ? message.channel_id : message.conversation_id
  return id !== active.id
}

export const totalUnread = (conversations: ConversationSummary[]): number =>
  conversations.reduce((sum, c) => sum + c.unread_count, 0)

/** Quantas DMs não lidas aparecem no trilho (como no Discord); as outras ficam no selo das DMs. */
export const MAX_RAIL_DMS = 5

/** Uma conversa no trilho (o que basta para mostrar e abrir). */
export interface RailDm {
  id: string
  title: string
  type: 'dm' | 'group'
  avatarUrl?: string | null
  unread: number
}

/** As conversas com não lidas que vão para o trilho, da mensagem mais nova para a mais velha. */
export const unreadRailDms = (conversations: ConversationSummary[]): ConversationSummary[] =>
  sortConversations(conversations.filter((c) => c.unread_count > 0)).slice(0, MAX_RAIL_DMS)

/** O que o trilho mostra de uma conversa: a foto da outra pessoa (no grupo, o ícone dele). */
export const railDmOf = (c: ConversationSummary, myId: string | undefined, nicknames?: Nicknames): RailDm => ({
  id: c.id,
  title: conversationTitle(c, myId, nicknames),
  type: c.type,
  avatarUrl: c.type === 'dm' ? c.other_user?.avatar_url : c.icon_url,
  unread: c.unread_count
})

/** As DMs não lidas do trilho. */
export const railDmsOf = (conversations: ConversationSummary[], myId: string | undefined, nicknames?: Nicknames): RailDm[] =>
  unreadRailDms(conversations).map((c) => railDmOf(c, myId, nicknames))

/** Texto do selo: 99+ para não estourar o círculo. */
export const badgeText = (count: number): string => (count > 99 ? '99+' : String(count))

/** Rótulo para leitor de tela. */
export const unreadLabel = (count: number): string =>
  count === 1 ? '1 mensagem não lida' : `${count} mensagens não lidas`
