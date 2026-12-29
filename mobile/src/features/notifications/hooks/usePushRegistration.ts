import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { silenceForeground } from '../lib/expoPush'
import { pushRegistration } from '../lib/pushSession'
import { useNotificationPrefsStore } from '../store/notificationPrefsStore'

/** Registra o aparelho para push depois do login. Sem Firebase configurado no build, não faz nada. */
export function usePushRegistration(): void {
  const signedIn = useAuthStore((s) => s.status === 'signedIn')
  const enabled = useNotificationPrefsStore((s) => s.enabled)

  useEffect(() => {
    silenceForeground()
  }, [])

  useEffect(() => {
    if (!signedIn) return
    // Desligou os avisos neste aparelho: o servidor esquece dele e para de mandar.
    if (!enabled) return void pushRegistration.forget()
    void pushRegistration.start()
    return () => pushRegistration.stop()
  }, [signedIn, enabled])
}
