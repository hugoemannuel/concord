import { useEffect } from 'react'
import { AppState } from 'react-native'
import { useRecargaStore, type RecargaStep } from '../store/recargaStore'

/** De quanto em quanto tempo a espera confere o pagamento, se o aviso do servidor se perder. */
const POLL_MS = 5000

/** Enquanto espera o pagamento, confere a cada 5 s e assim que a pessoa volta do app do banco. */
export function useRecargaPolling(step: RecargaStep): void {
  useEffect(() => {
    if (step !== 'waiting') return
    const poll = (): void => void useRecargaStore.getState().poll()
    const timer = setInterval(poll, POLL_MS)
    const sub = AppState.addEventListener('change', (state) => state === 'active' && poll())
    return () => {
      clearInterval(timer)
      sub.remove()
    }
  }, [step])
}
