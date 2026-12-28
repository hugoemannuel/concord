import { useEffect } from 'react'
import type { ActiveRoom } from '../lib/unreadCounts'
import { useActiveRoomStore } from '../store/activeRoomStore'
import { useConversationsStore } from '../store/conversationsStore'
import { useUnreadStore } from '../store/unreadStore'

/**
 * Chat à vista (`seen`): as mensagens dele não contam como não lidas, e abrir (ou voltar para ele) zera o que já havia.
 * Com o perfil ou a chamada por cima, ou o app em segundo plano, ninguém está lendo: volta a contar e a avisar.
 */
export function useActiveRoom(kind: ActiveRoom['kind'], id: string, serverId?: string, seen = true): void {
  useEffect(() => {
    if (!seen) return
    const room = { kind, id }
    useActiveRoomStore.getState().enter(room)
    return () => useActiveRoomStore.getState().leave(room)
  }, [kind, id, seen])
  const inFront = useActiveRoomStore((s) => s.active?.kind === kind && s.active.id === id)
  useEffect(() => {
    if (!inFront) return
    if (kind === 'channel') useUnreadStore.getState().clearChannel(id, serverId)
    else useConversationsStore.getState().markRead(id)
  }, [inFront, kind, id, serverId])
}
