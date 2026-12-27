import { onWsEvent } from '../../../shared/api/ws'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallStore } from '../../call/store/callStore'
import { useXpStatusStore } from '../store/xpStatusStore'

/**
 * Escuta `voice:xp_status` do servidor, descarta o estado ao trocar/sair da
 * call e reseta ao deslogar. Chamado uma vez na entrada do app.
 */
export function startXpStatus(): () => void {
  const offWs = onWsEvent((event) => useXpStatusStore.getState().handleWsEvent(event))
  const offCall = useCallStore.subscribe((next, prev) => {
    if (prev.callId && prev.callId !== next.callId) {
      useXpStatusStore.getState().clearCall(prev.callId)
    }
  })
  const offAuth = useAuthStore.subscribe((next, prev) => {
    if (prev.user && !next.user) useXpStatusStore.getState().reset()
  })
  return () => {
    offWs()
    offCall()
    offAuth()
  }
}
