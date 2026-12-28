import { useEffect } from 'react'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { isChosenStatus } from '../lib/presenceStatus'
import { usePresenceStore } from '../store/presenceStore'

interface PresencePayload {
  user_id?: string
  status?: unknown
  online?: unknown
}

/** Troquei o meu status em outro aparelho: vale aqui também (a bolinha do painel e o "Não perturbe" dos avisos). */
function followMyStatus({ user_id, status }: PresencePayload): void {
  const { user, setUser } = useAuthStore.getState()
  if (!user || user.id !== user_id) return
  // Conectado, eu só apareço offline se escolhi ficar invisível.
  const chosen = status === 'offline' ? 'invisible' : status
  if (isChosenStatus(chosen) && chosen !== user.status) setUser({ ...user, status: chosen })
}

/**
 * A bolinha de status das pessoas, em dia em qualquer tela (DMs, Amigos, membros): segue os avisos do servidor e, ao
 * reconectar, relê quem já apareceu, porque as mudanças do meio se perderam.
 */
export function usePresenceLive(signedIn: boolean): void {
  useEffect(() => {
    if (!signedIn) return
    const offEvents = onWsEvent((event) => {
      const payload = event.payload as PresencePayload | null
      if (event.type !== 'presence:update' || !payload) return
      usePresenceStore.getState().apply(payload)
      followMyStatus(payload)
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
