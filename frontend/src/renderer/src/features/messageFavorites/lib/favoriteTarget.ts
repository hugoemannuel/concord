import { friendName, type Nicknames } from '../../personalNotes/lib/friendNames'
import { channelPath, topicPath } from '../../topics/lib/topicRoute'
import type { FavoriteOrigin, MessageFavorite } from '../api/messageFavorites'

/** Para onde abrir a favorita: a rota da sala e a chave da sala (pulo até a mensagem). */
export interface FavoriteDestination {
  path: string
  room: string
}

/** O endereço do canal; o do tópico fica dentro do canal pai. */
function channelRoomPath(serverId: string, channelId: string, parentId: string | undefined): string {
  if (!parentId) return channelPath(serverId, channelId)
  return topicPath({ server_id: serverId, parent_id: parentId, id: channelId })
}

/** A sala da favorita; null quando não há onde abrir (indisponível ou origem incompleta). */
export function favoriteDestination(fav: MessageFavorite): FavoriteDestination | null {
  const { message, origin } = fav
  if (fav.unavailable || !message || !origin) return null
  if (message.channel_id) {
    if (!origin.server_id) return null
    return {
      path: channelRoomPath(origin.server_id, message.channel_id, origin.topic_parent_id),
      room: `channel:${message.channel_id}`
    }
  }
  const conversationId = message.conversation_id
  if (!conversationId) return null
  const room = `conversation:${conversationId}`
  if (origin.conversation_type === 'group') return { path: `/dm/c/${conversationId}`, room }
  return origin.dm_user ? { path: `/dm/${origin.dm_user.id}`, room } : null
}

/** O rótulo da origem: canal (com o servidor), DM (a outra pessoa) ou grupo. */
export interface FavoriteOriginLabel {
  kind: 'channel' | 'dm' | 'group'
  title: string
  detail?: string
}

/** `nicknames`: os apelidos que dei a amigos (a DM aparece pelo dele). */
export function originLabel(
  inChannel: boolean,
  origin: FavoriteOrigin,
  nicknames?: Nicknames
): FavoriteOriginLabel {
  if (inChannel) {
    return { kind: 'channel', title: origin.channel_name ?? '', detail: origin.server_name }
  }
  if (origin.conversation_type === 'group') {
    return { kind: 'group', title: origin.conversation_name || 'Grupo' }
  }
  const user = origin.dm_user
  return { kind: 'dm', title: user ? friendName(user, nicknames, 'Mensagem direta') : 'Mensagem direta' }
}

export function favoriteOrigin(fav: MessageFavorite, nicknames?: Nicknames): FavoriteOriginLabel {
  return originLabel(Boolean(fav.message?.channel_id), fav.origin ?? {}, nicknames)
}
