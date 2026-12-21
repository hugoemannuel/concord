import { request } from '../../../shared/api/client'
import { roomPath } from './messages'

/** Põe (add) ou tira a minha reação numa mensagem da sala (canal, DM ou grupo). */
export function sendReaction(
  room: string,
  messageId: string,
  emoji: string,
  add: boolean
): Promise<void> {
  const path = `${roomPath(room)}/messages/${messageId}/reactions`
  if (add) return request<void>(path, { method: 'POST', body: JSON.stringify({ emoji }) })
  return request<void>(`${path}?${new URLSearchParams({ emoji }).toString()}`, { method: 'DELETE' })
}
