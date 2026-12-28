import { useEffect } from 'react'
import { getCallState } from '../../call/api/calls'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { useParticipantsStore } from '../../call/store/participantsStore'
import { guestIdsOf } from '../lib/guestRoster'
import { useGuestRosterStore } from '../store/guestRosterStore'

/**
 * Mantém a lista de visitantes da call em que estou: relê o estado da call a
 * cada entrada ou saída (os dados de quem está nela trazem o guest_of).
 */
export function useGuestRoster(): void {
  const callId = useCallSessionStore((s) => (s.kind === 'channel' ? s.callId : null))
  const count = useParticipantsStore((s) => s.people.length)

  useEffect(() => {
    if (!callId) {
      useGuestRosterStore.getState().set([])
      return
    }
    let cancelled = false
    getCallState(callId)
      .then((state) => {
        if (!cancelled) useGuestRosterStore.getState().set(guestIdsOf(state))
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [callId, count])
}
