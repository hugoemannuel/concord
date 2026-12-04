import { useEffect } from 'react'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { useNotifySettingsStore } from '../store/notifySettingsStore'

/** Preferências de notificação (silenciar e nível) em dia: busca ao entrar e ao reconectar, e segue o que outro aparelho muda. */
export function useNotifySettingsLive(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  const meId = useAuthStore((s) => s.user?.id)
  useEffect(() => {
    if (!signedIn || !meId) return
    const fetch = () => void useNotifySettingsStore.getState().fetchSettings()
    fetch()
    const offReconnect = onRealtimeReconnect(fetch)
    const offEvents = onWsEvent((event) => useNotifySettingsStore.getState().handleWsEvent(event))
    return () => {
      offReconnect()
      offEvents()
    }
  }, [signedIn, meId])
}
