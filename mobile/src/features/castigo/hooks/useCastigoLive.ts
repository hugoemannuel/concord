import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { handleCastigoEvent } from '../lib/castigoEvents'
import { useCastigoStore } from '../store/castigoStore'

/** Na call de um servidor: carrega os castigos e a votação aberta e acompanha os dois pelo WebSocket. */
export function useCastigoLive(serverId: string | null, callId: string | null): void {
  useEffect(() => {
    if (!serverId) return
    void useCastigoStore.getState().load(serverId).catch(() => undefined)
    return onWsEvent((event) => handleCastigoEvent(event, { upsert: (c) => useCastigoStore.getState().upsert(c), setVote: (v) => useCastigoStore.getState().setVote(v) }))
  }, [serverId])
  useEffect(() => {
    if (callId) void useCastigoStore.getState().loadVote(callId).catch(() => undefined)
  }, [callId])
}
