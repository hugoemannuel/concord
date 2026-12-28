import { useEffect } from 'react'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { usePresenceStore } from '../store/presenceStore'

/**
 * A bolinha de status das pessoas, em dia em qualquer tela (DMs, Amigos, membros): segue os avisos do servidor e, ao
 * reconectar, relê quem já apareceu, porque as mudanças do meio se perderam.
 */
export function usePresenceLive(signedIn: boolean): void {
  useEffect(() => {
    if (!signedIn) return
    const offEvents = onWsEvent((event) => {
      if (event.type === 'presence:update' && event.payload) usePresenceStore.getState().apply(event.payload)
    })
    const offReconnect = onRealtimeReconnect(() => {
      const { statuses, load } = usePresenceStore.getState()
      void load(Object.keys(statuses))
    })
    return () => {
      offEvents()
      offReconnect()
    }
  }, [signedIn])
}
