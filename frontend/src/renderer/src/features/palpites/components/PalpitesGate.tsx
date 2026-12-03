import { useEffect } from 'react'
import { useAuthStore } from '../../auth/store/authStore'
import { useCallStore } from '../../call/store/callStore'
import { useRiotStore } from '../../riot/store/riotStore'
import { usePalpiteEvents } from '../hooks/usePalpiteEvents'
import { usePalpitesStore } from '../store/palpitesStore'

/**
 * Liga os avisos do WS dos palpites, lê a conta da Riot depois do login (o
 * modo LoL e a seção "Contas de jogo" dependem dela) e carrega os palpites
 * da call em que a pessoa está. Não desenha nada. Os pontos só são lidos
 * quando o painel abre (a primeira leitura dá os pontos iniciais).
 */
function PalpitesGate(): null {
  const logged = useAuthStore((s) => Boolean(s.accessToken))
  const callId = useCallStore((s) => s.callId)
  usePalpiteEvents(logged)

  useEffect(() => {
    if (logged) void useRiotStore.getState().load()
    else {
      usePalpitesStore.getState().reset()
      useRiotStore.getState().reset()
    }
  }, [logged])

  useEffect(() => {
    if (!logged || !callId) return
    void usePalpitesStore.getState().load(callId)
    return () => usePalpitesStore.getState().forgetCall(callId)
  }, [logged, callId])

  return null
}

export default PalpitesGate
