import { useEffect, useRef } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useXpStatusStore } from '../store/xpStatusStore'

/** Segue `voice:xp_status`, descarta o estado ao sair/trocar de call e reseta ao deslogar. */
export function useXpStatusEvents(): void {
  const callId = useCallSessionStore((s) => s.callId)
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  const previous = useRef<string | null>(null)

  useEffect(() => onWsEvent((event) => useXpStatusStore.getState().handleWsEvent(event)), [])

  useEffect(() => {
    if (previous.current && previous.current !== callId) {
      useXpStatusStore.getState().clearCall(previous.current)
    }
    previous.current = callId
  }, [callId])

  useEffect(() => {
    if (!signedIn) useXpStatusStore.getState().reset()
  }, [signedIn])
}
