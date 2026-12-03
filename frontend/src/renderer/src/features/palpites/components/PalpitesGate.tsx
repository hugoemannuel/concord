import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallStore } from '../../call/store/callStore'
import { useGuestSessionStore } from '../../guests/store/guestSessionStore'
import { useRiotStore } from '../../riot/store/riotStore'
import { usePalpiteEvents } from '../hooks/usePalpiteEvents'
import { reloadOnReconnect } from '../store/palpitesReconnect'
import { usePalpitesStore } from '../store/palpitesStore'

/**
 * Liga os avisos do WS dos palpites, lê a conta da Riot depois do login (a
 * entrada "Contas de jogo" das configurações depende dela; o visitante sem
 * conta não tem configurações e a rota /riot/conta o recusaria) e carrega
 * os palpites da call em que a pessoa está, de novo quando o WS volta de uma
 * queda. Não desenha nada. Os pontos só são lidos quando o painel abre (a
 * primeira leitura dá os pontos iniciais).
 */
function PalpitesGate(): null {
  const logged = useAuthStore((s) => Boolean(s.accessToken))
  const anonymousGuest = useGuestSessionStore((s) => s.anonymous)
  const callId = useCallStore((s) => s.callId)
  usePalpiteEvents(logged)

  useEffect(() => {
    if (logged && !anonymousGuest) void useRiotStore.getState().load()
  }, [logged, anonymousGuest])

  useEffect(() => {
    if (logged) return
    usePalpitesStore.getState().reset()
    useRiotStore.getState().reset()
  }, [logged])

  useEffect(() => {
    if (!logged) return
    return reloadOnReconnect(() => useCallStore.getState().callId)
  }, [logged])

  useEffect(() => {
    if (!logged || !callId) return
    void usePalpitesStore.getState().load(callId)
    return () => usePalpitesStore.getState().forgetCall(callId)
  }, [logged, callId])

  return null
}

export default PalpitesGate
