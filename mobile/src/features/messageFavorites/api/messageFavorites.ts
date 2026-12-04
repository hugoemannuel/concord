import { request } from '../../../shared/api/client'

// Porte do api/messageFavorites do desktop (ADR 0062): por ora o app só marca e desmarca; a tela das favoritas
// vem depois.
const FAVORITES = '/users/me/message-favorites'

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
