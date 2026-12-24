import { request } from '../../../shared/api/client'
import type { Message } from './messages'

/** Onde a mensagem está: canal de texto ou conversa (DM ou grupo). */
export interface RoomRef {
  kind: 'channel' | 'conversation'
  id: string
}

const roomPath = (room: RoomRef): string => (room.kind === 'channel' ? `/channels/${room.id}` : `/conversations/${room.id}`)

/** Edita o texto de uma mensagem sua. */
export function editMessage(room: RoomRef, messageId: string, content: string): Promise<Message> {
  return request<Message>(`${roomPath(room)}/messages/${messageId}`, { method: 'PATCH', body: JSON.stringify({ content }) })
}

export function deleteMessage(room: RoomRef, messageId: string): Promise<void> {
  return request<void>(`${roomPath(room)}/messages/${messageId}`, { method: 'DELETE' })
}

export function addReaction(room: RoomRef, messageId: string, emoji: string, isSuper: boolean): Promise<void> {
  return request<void>(`${roomPath(room)}/messages/${messageId}/reactions`, { method: 'POST', body: JSON.stringify({ emoji, super: isSuper }) })
}

export function removeReaction(room: RoomRef, messageId: string, emoji: string): Promise<void> {
  const query = new URLSearchParams({ emoji })
  return request<void>(`${roomPath(room)}/messages/${messageId}/reactions?${query.toString()}`, { method: 'DELETE' })
}

/** Fixar é só de canal (como no desktop). */
export function pinMessage(channelId: string, messageId: string): Promise<void> {
  return request<void>(`/channels/${channelId}/pins/${messageId}`, { method: 'PUT' })
}

export function unpinMessage(channelId: string, messageId: string): Promise<void> {
  return request<void>(`/channels/${channelId}/pins/${messageId}`, { method: 'DELETE' })
}
