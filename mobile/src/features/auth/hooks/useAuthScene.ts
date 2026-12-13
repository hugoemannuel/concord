import { useCallback, useEffect, useRef, useState } from 'react'
import { FLICKER_STEP_MS, FLICKER_STEPS } from '../lib/authScene'

/**
 * A luz que pisca ao entrar: enquanto roda, `flicker` manda no brilho da
 * luminária; a promessa resolve quando a luz fica acesa de vez (menos de 1 s).
 */
export function useFlicker(): { flicker: number | null; play: () => Promise<void> } {
  const [flicker, setFlicker] = useState<number | null>(null)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  const play = useCallback(
    () =>
      new Promise<void>((resolve) => {
        FLICKER_STEPS.forEach((v, i) => timers.current.push(setTimeout(() => setFlicker(v), i * FLICKER_STEP_MS)))
        timers.current.push(setTimeout(resolve, FLICKER_STEPS.length * FLICKER_STEP_MS + 80))
      }),
    []
  )
  return { flicker, play }
}

/** Liga `shake` por um instante (erro ao enviar): a luminária balança. */
export function useShake(): { shake: boolean; trigger: () => void } {
  const [shake, setShake] = useState(false)
  const trigger = useCallback(() => {
    setShake(true)
    setTimeout(() => setShake(false), 600)
  }, [])
  return { shake, trigger }
}

/** Contagem regressiva em segundos; `restart` volta ao início. */
export function useCountdown(seconds: number): { left: number; restart: () => void } {
  const [left, setLeft] = useState(seconds)
  useEffect(() => {
    if (left <= 0) return
    const t = setTimeout(() => setLeft((s) => s - 1), 1000)
    return () => clearTimeout(t)
  }, [left])
  return { left, restart: () => setLeft(seconds) }
}
