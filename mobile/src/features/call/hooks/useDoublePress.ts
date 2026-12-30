import { useEffect, useRef } from 'react'

/** Quanto se espera pelo segundo toque. */
export const DOUBLE_PRESS_MS = 260

/**
 * O `onPress` de quem tem toque simples e duplo. Sem o duplo, o simples sai na hora; com ele, espera para saber se vem
 * o segundo. Sem nenhum dos dois devolve undefined (não é tocável).
 */
export function useDoublePress(onSingle: (() => void) | undefined, onDouble: (() => void) | undefined): (() => void) | undefined {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const forget = (): void => {
    if (timer.current) clearTimeout(timer.current)
    timer.current = null
  }
  useEffect(() => forget, [])
  if (!onDouble) return onSingle
  return () => {
    if (timer.current) {
      forget()
      return onDouble()
    }
    timer.current = setTimeout(() => {
      timer.current = null
      onSingle?.()
    }, DOUBLE_PRESS_MS)
  }
}
