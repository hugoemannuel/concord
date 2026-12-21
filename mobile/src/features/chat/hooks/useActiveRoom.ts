import { useEffect } from 'react'
import type { ActiveRoom } from '../lib/unreadCounts'
import { useActiveRoomStore } from '../store/activeRoomStore'
import { useConversationsStore } from '../store/conversationsStore'
import { useUnreadStore } from '../store/unreadStore'

/** Chat aberto: as mensagens dele não contam como não lidas, e abrir (ou voltar para ele) zera o que já havia. */
export function useActiveRoom(kind: ActiveRoom['kind'], id: string, serverId?: string): void {
  useEffect(() => {
    const room = { kind, id }
    useActiveRoomStore.getState().enter(room)
    return () => useActiveRoomStore.getState().leave(room)
  }, [kind, id])
  const inFront = useActiveRoomStore((s) => s.active?.kind === kind && s.active.id === id)
  useEffect(() => {
    if (!inFront) return
    if (kind === 'channel') useUnreadStore.getState().clearChannel(id, serverId)
    else useConversationsStore.getState().markRead(id)
  }, [inFront, kind, id, serverId])
}
