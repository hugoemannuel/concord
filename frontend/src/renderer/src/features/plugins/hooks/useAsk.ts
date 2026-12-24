import { useCallback, useEffect, useRef, useState } from 'react'

export interface Ask<T> {
  /** A pergunta na tela; null = nenhuma. */
  question: T | null
  /** Mostra a pergunta e espera a resposta. */
  ask: (question: T) => Promise<boolean>
  answer: (yes: boolean) => void
}

/** Uma pergunta de sim ou não por vez. Outra pergunta ou sair da tela vale "não". */
export function useAsk<T>(): Ask<T> {
  const [question, setQuestion] = useState<T | null>(null)
  const pending = useRef<((yes: boolean) => void) | null>(null)

  const answer = useCallback((yes: boolean): void => {
    pending.current?.(yes)
    pending.current = null
    setQuestion(null)
  }, [])

  const ask = useCallback((next: T): Promise<boolean> => {
    pending.current?.(false)
    setQuestion(next)
    return new Promise((resolve) => {
      pending.current = resolve
    })
  }, [])

  useEffect(() => () => pending.current?.(false), [])

  return { question, ask, answer }
}
