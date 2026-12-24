import { useEffect, useRef } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import type { Message } from '../api/messages'
import { belongsTo, type EventTarget } from '../lib/messageEvents'
import { startsSuper } from '../lib/reactions'
import { isOwnSuperEcho } from '../store/ownSuperReactions'
import { useSuperBurstStore } from '../store/superBurstStore'

interface ReactionPayload {
  channel_id?: string | null
  conversation_id?: string | null
  message_id?: string
  user_id?: string
  emoji?: string
  super?: boolean
}

/** O eco da minha própria super reação, que já animou no toque. */
const isMyEcho = (messageId: string, userId: string, emoji: string): boolean =>
  userId === useAuthStore.getState().user?.id && isOwnSuperEcho(messageId, emoji)

/** A mensagem está carregada e a pessoa ainda não era super nela: estoura uma vez. */
function burstOf(messages: Message[], p: ReactionPayload): { messageId: string; emoji: string } | null {
  const { message_id: messageId, user_id: userId, emoji } = p
  if (!p.super || !messageId || !userId || !emoji || isMyEcho(messageId, userId, emoji)) return null
  const message = messages.find((m) => m.id === messageId)
  return message && startsSuper(message.reactions, emoji, userId) ? { messageId, emoji } : null
}

/** Super reações que chegam ao vivo neste chat: põe a animação em cena. */
export function useSuperBursts({ kind, id }: EventTarget, messages: Message[]): void {
  const current = useRef(messages)
  useEffect(() => {
    current.current = messages
  }, [messages])
  useEffect(
    () =>
      onWsEvent((event) => {
        if (event.type !== 'message:reaction:add') return
        const payload = (event.payload ?? {}) as ReactionPayload
        const burst = belongsTo({ kind, id }, payload) ? burstOf(current.current, payload) : null
        if (burst) useSuperBurstStore.getState().play(burst.messageId, burst.emoji)
      }),
    [kind, id]
  )
}
