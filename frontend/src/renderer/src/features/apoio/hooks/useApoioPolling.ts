import { useEffect } from 'react'
import { useApoioStore, type ApoioStep } from '../store/apoioStore'

const POLL_MS = 5000

/** Enquanto espera o Pix, confere a cobrança a cada 5 s (se o aviso do WS se perder). */
export function useApoioPolling(step: ApoioStep): void {
  useEffect(() => {
    if (step !== 'pix') return
    const id = window.setInterval(() => void useApoioStore.getState().poll(), POLL_MS)
    return () => window.clearInterval(id)
  }, [step])
}
