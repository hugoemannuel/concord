import { useEffect, useState } from 'react'
import { useReducedMotion } from './useReducedMotion'

const DURATION_MS = 1300
const DELAY_MS = 450

const easeOut = (t: number): number => 1 - (1 - t) ** 4

/** De 0 até `value`, freando no fim; com movimento reduzido, já no valor. */
export function useCountUp(value: number): number {
  const reduced = useReducedMotion()
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (reduced) return
    let frame = 0
    const start = performance.now() + DELAY_MS
    const tick = (now: number): void => {
      const t = Math.min(1, Math.max(0, (now - start) / DURATION_MS))
      setShown(Math.round(value * easeOut(t)))
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value, reduced])
  return reduced ? value : shown
}
