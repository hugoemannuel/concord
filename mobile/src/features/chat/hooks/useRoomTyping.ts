import { useCallback, useEffect, useMemo, useState } from 'react'
import { useServerMembersStore } from '../../servers/store/serverMembersStore'
import { useFriendNicknameStore } from '../../personalNotes/store/friendNicknameStore'
import { onWsEvent, type WsEvent } from '../../../shared/api/ws'
import { addTyper, nextTypingExpiry, parseTypingStyle, pruneTypers, removeTyper, soloTypingStyle, typersIn, type TypingByRoom, type TypingStyle } from '../lib/typing'

interface TypingPayload {
  room?: string
  user_id?: string
  display_name?: string
  username?: string
  style?: unknown
  message?: { channel_id?: string | null; conversation_id?: string | null; author_id?: string }
}

/** Sala da mensagem nova, no mesmo formato do aviso de digitando ("channel:id" / "conversation:id"). */
const roomOfMessage = (m: NonNullable<TypingPayload['message']>): string | null =>
  m.channel_id ? `channel:${m.channel_id}` : m.conversation_id ? `conversation:${m.conversation_id}` : null

/** Aplica um evento do WS ao estado de quem digita (null = nada mudou). */
function applyTypingEvent(state: TypingByRoom, event: WsEvent, meId: string | undefined): TypingByRoom | null {
  const p = (event.payload ?? {}) as TypingPayload
  if (event.type === 'typing' && p.room && p.user_id && p.user_id !== meId) {
    return addTyper(state, p.room, p.user_id, p.display_name || p.username || 'Alguém', Date.now(), parseTypingStyle(p.style))
  }
  if (event.type === 'typing:stop' && p.room && p.user_id) return removeTyper(state, p.room, p.user_id)
  const room = event.type === 'message:create' && p.message?.author_id ? roomOfMessage(p.message) : null
  // A mensagem da pessoa chegou: ela parou de digitar.
  return room ? removeTyper(state, room, p.message!.author_id!) : null
}

/** Apelido de quem digita: o do servidor (canal) ou, em DM e grupo, o que dei a um amigo. */
export function useServerNicknameOf(serverId: string | undefined): (userId: string) => string | undefined {
  const members = useServerMembersStore((s) => (serverId ? s.byServer[serverId] : undefined))
  const nicknames = useFriendNicknameStore((s) => (serverId ? undefined : s.nicknames))
  return useCallback(
    (userId: string) => (nicknames ? nicknames[userId] : members?.find((m) => m.user_id === userId)?.nickname?.trim() || undefined),
    [members, nicknames]
  )
}

export interface RoomTyping {
  names: string[]
  /** A animação e a frase de quem digita sozinho (docs/adr/0118). */
  style?: TypingStyle
}

/**
 * Quem está digitando na sala aberta (eventos typing/typing:stop do WS); some sozinho 5 s depois do último aviso.
 * `nicknameOf`: o apelido (do servidor ou de amigo) ganha do nome que veio no aviso.
 */
export function useRoomTyping(room: string, meId: string | undefined, nicknameOf?: (userId: string) => string | undefined): RoomTyping {
  const [state, setState] = useState<TypingByRoom>({})
  useEffect(() => {
    setState({})
    return onWsEvent((event) => setState((s) => applyTypingEvent(s, event, meId) ?? s))
  }, [room, meId])
  useEffect(() => {
    const next = nextTypingExpiry(state)
    if (next === null) return
    const timer = setTimeout(() => setState((s) => pruneTypers(s, Date.now())), Math.max(0, next - Date.now()))
    return () => clearTimeout(timer)
  }, [state])
  return useMemo(() => {
    const typers = typersIn(state, room, meId)
    return { names: typers.map((t) => nicknameOf?.(t.userId) ?? t.name), style: soloTypingStyle(typers) }
  }, [state, room, meId, nicknameOf])
}
