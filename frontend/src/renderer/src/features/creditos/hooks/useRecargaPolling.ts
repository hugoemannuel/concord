import { useEffect } from 'react'
import { useCreditosStore, type RecargaStep } from '../store/creditosStore'

const POLL_MS = 5000

/** Enquanto espera o pagamento, confere a recarga a cada 5 s (se o aviso do WS se perder). */
export function useRecargaPolling(step: RecargaStep): void {
  useEffect(() => {
    if (step !== 'waiting') return
    const id = window.setInterval(() => void useCreditosStore.getState().poll(), POLL_MS)
    return () => window.clearInterval(id)
  }, [step])
}
