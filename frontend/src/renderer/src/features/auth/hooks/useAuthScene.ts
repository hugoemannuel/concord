import { useCallback, useEffect, useRef, useState } from 'react'
import { getInvitePreview, type InvitePreview } from '../../servers/api/invites'
import { FLICKER_STEP_MS, FLICKER_STEPS } from '../lib/authScene'

/**
 * A luz que pisca ao entrar: enquanto roda, `flicker` manda no brilho da
 * luminária; a promessa resolve quando a luz fica acesa de vez (menos de 1 s).
 */
export function useFlicker(): { flicker: number | null; play: () => Promise<void> } {
  const [flicker, setFlicker] = useState<number | null>(null)
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])
  const play = useCallback(
    () =>
      new Promise<void>((resolve) => {
        FLICKER_STEPS.forEach((v, i) => {
          timers.current.push(window.setTimeout(() => setFlicker(v), i * FLICKER_STEP_MS))
        })
        timers.current.push(window.setTimeout(resolve, FLICKER_STEPS.length * FLICKER_STEP_MS + 80))
      }),
    []
  )
  return { flicker, play }
}

/** Balança a luminária por um instante (erro ao enviar). */
export function useShake(): { shake: boolean; trigger: () => void } {
  const [shake, setShake] = useState(false)
  const trigger = useCallback(() => {
    setShake(true)
    window.setTimeout(() => setShake(false), 750)
  }, [])
  return { shake, trigger }
}

/** Contagem regressiva em segundos; `restart` volta ao início. */
export function useCountdown(seconds: number): { left: number; restart: () => void } {
  const [left, setLeft] = useState(seconds)
  useEffect(() => {
    if (left <= 0) return
    const t = window.setTimeout(() => setLeft((s) => s - 1), 1000)
    return () => window.clearTimeout(t)
  }, [left])
  return { left, restart: () => setLeft(seconds) }
}

/** Prévia pública do convite (servidor, online, membros); null enquanto carrega ou se falhar. */
export function useInvitePreview(code: string | null): InvitePreview | null {
  const [preview, setPreview] = useState<InvitePreview | null>(null)
  useEffect(() => {
    if (!code) return
    let alive = true
    getInvitePreview(code)
      .then((p) => alive && setPreview(p))
      .catch(() => alive && setPreview(null))
    return () => {
      alive = false
    }
  }, [code])
  return code ? preview : null
}
