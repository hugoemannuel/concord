import { useEffect } from 'react'
import { AppState } from 'react-native'
import { onRealtimeOpen, realtime } from '../../../shared/api/realtime'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { createPhoneActivity } from '../lib/phoneActivity'
import { phoneActivityPort } from '../lib/phoneActivityNative'
import { usePhoneActivityPrefsStore } from '../store/phoneActivityPrefsStore'

/**
 * Publica o jogo e a música deste celular (ADR 0164) enquanto há conta e o app está vivo: na tela, ou em chamada (o
 * serviço da chamada já o mantém rodando com outro app aberto). Fora disso não lê nada: não há serviço só para isto.
 */
export function usePhoneActivity(): void {
  const userId = useAuthStore((s) => (s.status === 'signedIn' ? (s.user?.id ?? null) : null))

  useEffect(() => {
    usePhoneActivityPrefsStore.getState().use(userId)
    const port = userId ? phoneActivityPort() : null
    if (!port) return
    const { noteItem } = usePhoneActivityPrefsStore.getState()
    const activity = createPhoneActivity({
      port,
      prefs: () => usePhoneActivityPrefsStore.getState().prefs,
      noteItem,
      send: (type, payload) => realtime.sendEvent(type, payload)
    })
    let onScreen = AppState.currentState !== 'background'
    const sync = (): void => activity.sync(onScreen || useCallSessionStore.getState().phase !== 'idle')
    sync()
    const app = AppState.addEventListener('change', (state) => {
      onScreen = state !== 'background'
      sync()
    })
    const stops = [
      usePhoneActivityPrefsStore.subscribe(sync),
      useCallSessionStore.subscribe((now, before) => {
        if ((now.phase === 'idle') !== (before.phase === 'idle')) sync()
      }),
      onRealtimeOpen(activity.reopened)
    ]
    return () => {
      app.remove()
      stops.forEach((stop) => stop())
      activity.stop()
    }
  }, [userId])
}
