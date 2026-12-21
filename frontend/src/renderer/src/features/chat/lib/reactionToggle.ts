import type { Message } from '../api/messages'
import { applyReactionAdd, applyReactionRemove, type ReactionForm } from './reactions'

/**
 * Lista de mensagens por sala com a reação de `userId` na forma `form` (null =
 * sem reação) na mensagem `messageId` da sala `room`. As outras salas e
 * mensagens ficam como estavam.
 */
export function withReaction(
  byRoom: Record<string, Message[]>,
  room: string,
  messageId: string,
  emoji: string,
  userId: string,
  form: ReactionForm | null
): Record<string, Message[]> {
  const apply = (reactions: Message['reactions']): Message['reactions'] =>
    form
      ? applyReactionAdd(reactions, emoji, userId, form === 'super')
      : applyReactionRemove(reactions, emoji, userId)
  return {
    ...byRoom,
    [room]: (byRoom[room] ?? []).map((m) =>
      m.id === messageId ? { ...m, reactions: apply(m.reactions) } : m
    )
  }
}
