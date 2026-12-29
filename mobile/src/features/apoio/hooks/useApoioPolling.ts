import { useEffect } from 'react'
import { AppState } from 'react-native'
import { useApoioStore, type ApoioStep } from '../store/apoioStore'

const POLL_MS = 5000

/** Enquanto espera o Pix, confere a cobrança a cada 5 s e assim que a pessoa volta do app do banco. */
export function useApoioPolling(step: ApoioStep): void {
  useEffect(() => {
    if (step !== 'pix') return
    const poll = (): void => void useApoioStore.getState().poll()
    const id = setInterval(poll, POLL_MS)
    const sub = AppState.addEventListener('change', (state) => state === 'active' && poll())
    return () => {
      clearInterval(id)
      sub.remove()
    }
  }, [step])
}
