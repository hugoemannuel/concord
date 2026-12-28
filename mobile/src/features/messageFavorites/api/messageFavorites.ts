import { request } from '../../../shared/api/client'
import type { MessageOrigin } from '../../agenda/api/agenda'
import type { Message } from '../../chat/api/messages'

// Porte do api/messageFavorites do desktop (ADR 0062).
const FAVORITES = '/users/me/message-favorites'

/**
 * Um item da lista. `unavailable`: a pessoa não lê mais a sala (saiu do servidor, perdeu o cargo, saiu do grupo);
 * vem só o id, para poder tirar.
 */
export interface MessageFavorite {
  message_id: string
  favorited_at: string
  unavailable?: boolean
  message?: Message
  origin?: MessageOrigin
}

/** As favoritas, da mais recente à mais antiga. */
export function listMessageFavorites(): Promise<MessageFavorite[]> {
  return request<MessageFavorite[]>(FAVORITES)
}

/** Só os ids (o menu da mensagem diz se ela é favorita). */
export function listMessageFavoriteIds(): Promise<string[]> {
  return request<string[]>(`${FAVORITES}/ids`)
}

export function addMessageFavorite(messageId: string): Promise<void> {
  return request<void>(`${FAVORITES}/${encodeURIComponent(messageId)}`, { method: 'PUT' })
}

export function removeMessageFavorite(messageId: string): Promise<void> {
  return request<void>(`${FAVORITES}/${encodeURIComponent(messageId)}`, { method: 'DELETE' })
}
