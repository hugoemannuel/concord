import { useEffect } from 'react'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { hasSession, useAuthStore } from '../../auth/store/authStore'
import { getGuestPasses } from '../api/guestInvites'
import { useGuestVisitsStore } from '../store/guestVisitsStore'
import { handleGuestWsEvent } from '../store/guestWsEvents'
import { useGuestRoster } from './useGuestRoster'

/** Sem resposta, fica o que já havia; mas "já leu", para a tela da visita não esperar para sempre. */
function loadVisits(): void {
  const visits = useGuestVisitsStore.getState()
  getGuestPasses()
    .then(visits.set)
    .catch(() => visits.set(useGuestVisitsStore.getState().visits))
}

/** Os visitantes em tempo real: os eventos guest:*, as visitas da conta (trilho) e quem é visitante na call em que estou. */
export function useGuestsLive(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  const online = useAuthStore(hasSession)

  useEffect(() => (online ? onWsEvent(handleGuestWsEvent) : undefined), [online])

  useEffect(() => {
    if (!signedIn) return
    loadVisits()
    const off = onRealtimeReconnect(loadVisits)
    return () => {
      off()
      useGuestVisitsStore.getState().reset()
    }
  }, [signedIn])

  useGuestRoster()
}
