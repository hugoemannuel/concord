import { useCallback, useRef, useState } from 'react'
import { commit, startHistory, undo, type EditState } from '../lib/editState'

export interface EditHistory {
  /** O que está na tela, com o gesto em andamento. */
  shown: EditState
  /** O último estado confirmado. */
  now: EditState
  changed: boolean
  canUndo: boolean
  /** A função recebe o estado mais novo (para o que termina depois, como uma figurinha baixando). */
  apply: (next: EditState | ((now: EditState) => EditState), tag?: string) => void
  /** Durante o gesto: mostra sem contar no desfazer. */
  preview: (next: EditState) => void
  /** Fim do gesto: o que estava à mostra passa a valer, como um passo só. */
  settle: () => void
  undo: () => void
}

/** A edição, com o desfazer único (recorte, giro, traço…) na ordem em que foi feita. */
export function useEditHistory(initial: EditState): EditHistory {
  const [history, setHistory] = useState(() => startHistory(initial))
  const [live, setLive] = useState<EditState | null>(null)
  // O soltar pode chegar antes do último desenho na tela: quem confirma é a referência.
  const current = useRef<EditState | null>(null)

  const preview = useCallback((next: EditState | null) => {
    current.current = next
    setLive(next)
  }, [])
  const apply = useCallback<EditHistory['apply']>(
    (next, tag) => setHistory((h) => commit(h, typeof next === 'function' ? next(h.now) : next, tag)),
    []
  )
  const settle = useCallback(() => {
    if (current.current) apply(current.current)
    preview(null)
  }, [apply, preview])

  return {
    shown: live ?? history.now,
    now: history.now,
    changed: history.now !== initial,
    canUndo: history.past.length > 0,
    apply,
    preview,
    settle,
    undo: useCallback(() => setHistory(undo), [])
  }
}
