import { useEffect } from 'react'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { useNotifySettingsStore } from '../store/notifySettingsStore'

let ready = false

/** As preferências já foram buscadas nesta sessão (ou a busca falhou, e vale o padrão)? Quem conta não lidas espera por elas. */
export const notifySettingsReady = (): boolean => ready

/** Preferências de notificação (silenciar e nível) em dia: busca ao entrar e ao reconectar, e segue o que outro aparelho muda. */
export function useNotifySettingsLive(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  const meId = useAuthStore((s) => s.user?.id)
  useEffect(() => {
    if (!signedIn || !meId) return
    const fetch = (): void => {
      void useNotifySettingsStore
        .getState()
        .fetchSettings()
        .then(() => (ready = true))
    }
    fetch()
    const offReconnect = onRealtimeReconnect(fetch)
    const offEvents = onWsEvent((event) => useNotifySettingsStore.getState().handleWsEvent(event))
    return () => {
      ready = false
      offReconnect()
      offEvents()
    }
  }, [signedIn, meId])
}
