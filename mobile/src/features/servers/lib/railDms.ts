import type { Nicknames } from '../../personalNotes/lib/friendNames'
import type { ConversationSummary } from '../../chat/api/conversations'
import { railDmOf, unreadLabel, type RailDm } from '../../chat/lib/unreadCounts'

/** Uma conversa logo abaixo do ícone de DMs: tem não lida, é a da minha chamada, ou as duas coisas. */
export interface RailItem extends RailDm {
  inCall?: boolean
}

/** A chamada privada (DM ou grupo) em que estou, com o que ela já sabe do outro lado. */
export interface PrivateCall {
  conversationId: string | null
  type: RailDm['type']
  name: string
  /** Na DM, a foto de quem já está na chamada. */
  personAvatar: string | null
}

/** O item da chamada; conversa que não está na lista usa o nome e a foto que a chamada tem. */
export function callRailItem(call: PrivateCall | null, conversations: ConversationSummary[], myId: string | undefined, nicknames?: Nicknames): RailItem | null {
  if (!call) return null
  const conversation = conversations.find((c) => c.id === call.conversationId)
  if (conversation) return { ...railDmOf(conversation, myId, nicknames), inCall: true }
  return { id: call.conversationId ?? 'chamada', title: call.name, type: call.type, avatarUrl: call.personAvatar, unread: 0, inCall: true }
}

/** A chamada vem primeiro; a mesma conversa com não lidas não se repete. */
export const railItems = (unread: RailDm[], call: RailItem | null): RailItem[] =>
  call ? [call, ...unread.filter((dm) => dm.id !== call.id)] : unread

/** "Ana, em chamada, 2 mensagens não lidas". */
export const railLabel = (item: RailItem): string =>
  [item.title, item.inCall ? 'em chamada' : null, item.unread > 0 ? unreadLabel(item.unread) : null].filter(Boolean).join(', ')
