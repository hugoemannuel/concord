import { useEffect, useRef } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useBoostStore } from '../store/boostStore'

/** Segue o `voice:boost` do servidor e, ao sair da call (ou trocar de call), descarta o bônus dela. */
export function useBoostEvents(): void {
  const callId = useCallSessionStore((s) => s.callId)
  const previous = useRef<string | null>(null)
  useEffect(() => onWsEvent((event) => useBoostStore.getState().handleWsEvent(event)), [])
  useEffect(() => {
    if (previous.current && previous.current !== callId) useBoostStore.getState().clearCall(previous.current)
    previous.current = callId
  }, [callId])
}
