import { request } from '../../../shared/api/client'
import type { ReactionForm } from '../lib/reactions'
import { roomPath } from './messages'

/**
 * Deixa a minha reação numa mensagem da sala (canal, DM ou grupo) na forma
 * pedida; null tira.
 */
export function sendReaction(
  room: string,
  messageId: string,
  emoji: string,
  form: ReactionForm | null
): Promise<void> {
  const path = `${roomPath(room)}/messages/${messageId}/reactions`
  if (form) {
    return request<void>(path, {
      method: 'POST',
      body: JSON.stringify({ emoji, super: form === 'super' })
    })
  }
  return request<void>(`${path}?${new URLSearchParams({ emoji }).toString()}`, { method: 'DELETE' })
}
