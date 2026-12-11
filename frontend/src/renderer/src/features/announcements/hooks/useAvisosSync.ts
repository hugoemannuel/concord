import { useEffect } from 'react'
import { onWsEvent } from '../../../shared/api/ws'
import { useConnectionStore } from '../../../shared/store/connectionStore'
import { useAuthStore } from '../../auth/store/authStore'
import { useAvisosStore } from '../store/avisosStore'

/** Busca os avisos a cada (re)conexão e recebe na hora os enviados com o app aberto. */
export function useAvisosSync(): void {
  const logged = useAuthStore((s) => Boolean(s.accessToken))
  const connected = useConnectionStore((s) => s.ws.phase === 'open')

  useEffect(() => {
    if (!logged) {
      useAvisosStore.getState().reset()
      return
    }
    return onWsEvent((e) => useAvisosStore.getState().handleWsEvent(e))
  }, [logged])

  useEffect(() => {
    if (logged && connected) void useAvisosStore.getState().load()
  }, [logged, connected])
}
