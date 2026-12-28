// Cópia do desktop (frontend/src/renderer/src/features/plugins/hooks/useAsk.ts): mantenha os dois iguais.
import { useCallback, useEffect, useRef, useState } from 'react'

export interface Ask<T> {
  /** A pergunta na tela; null = nenhuma. */
  question: T | null
  /** Mostra a pergunta e espera a resposta. */
  ask: (question: T) => Promise<boolean>
  answer: (yes: boolean) => void
}

/**
 * Uma pergunta de sim ou não por vez. Com uma na tela, outra já nasce "não": trocar
 * o texto debaixo do dedo faria a pessoa aceitar o que não leu. Sair da tela, idem.
 */
export function useAsk<T>(): Ask<T> {
  const [question, setQuestion] = useState<T | null>(null)
  const pending = useRef<((yes: boolean) => void) | null>(null)

  const answer = useCallback((yes: boolean): void => {
    pending.current?.(yes)
    pending.current = null
    setQuestion(null)
  }, [])

  const ask = useCallback((next: T): Promise<boolean> => {
    if (pending.current) return Promise.resolve(false)
    setQuestion(next)
    return new Promise((resolve) => {
      pending.current = resolve
    })
  }, [])

  useEffect(
    () => () => {
      pending.current?.(false)
      pending.current = null
    },
    []
  )

  return { question, ask, answer }
}
