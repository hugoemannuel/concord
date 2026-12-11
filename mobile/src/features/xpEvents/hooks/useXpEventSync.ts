import { useEffect } from 'react'
import { onRealtimeOpen } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { useXpEventStore } from '../store/xpEventStore'

/** Busca o evento de XP ativo a cada abertura do tempo real e segue o `xp:event`. */
export function useXpEventSync(): void {
  useEffect(() => onRealtimeOpen(() => void useXpEventStore.getState().load()), [])
  useEffect(() => onWsEvent((event) => useXpEventStore.getState().handleWsEvent(event)), [])
}
