import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallStore } from '../../call/store/callStore'
import { useGuestSessionStore } from '../../guests/store/guestSessionStore'
import { loadGameAccounts, resetGameAccounts } from '../../jogos/store/contasDeJogo'
import { usePalpiteEvents } from '../hooks/usePalpiteEvents'
import { followCall } from '../store/palpitesCall'
import { reloadOnReconnect } from '../store/palpitesReconnect'
import { usePalpitesStore } from '../store/palpitesStore'

/**
 * Depois do login, lê os pontos uma vez: a resposta diz se a pessoa vê os
 * palpites (enabled, a prévia do time) e, para o time, dá os pontos
 * iniciais. Só com enabled liga os avisos do WS e carrega os palpites da
 * call em que a pessoa está, de novo quando o WS volta de uma queda (que
 * também reaprende o enabled). Lê as contas de jogo depois do login (a
 * entrada "Contas de jogo" das configurações depende delas; o visitante sem
 * conta não tem configurações e as rotas das contas o recusariam). Não
 * desenha nada.
 */
function PalpitesGate(): null {
  const logged = useAuthStore((s) => Boolean(s.accessToken))
  const anonymousGuest = useGuestSessionStore((s) => s.anonymous)
  const callId = useCallStore((s) => s.callId)
  const enabled = usePalpitesStore((s) => s.enabled)
  usePalpiteEvents(logged && enabled)

  useEffect(() => {
    if (logged && !anonymousGuest) loadGameAccounts()
  }, [logged, anonymousGuest])

  useEffect(() => {
    if (logged) {
      void usePalpitesStore.getState().loadPoints()
      return
    }
    usePalpitesStore.getState().reset()
    resetGameAccounts()
  }, [logged])

  useEffect(() => {
    if (!logged) return
    return reloadOnReconnect(() => useCallStore.getState().callId)
  }, [logged])

  useEffect(() => followCall(callId, logged && enabled), [logged, enabled, callId])

  return null
}

export default PalpitesGate
