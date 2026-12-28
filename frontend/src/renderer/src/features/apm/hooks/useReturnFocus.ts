import { useEffect, useRef } from 'react'
import { focusItemRow, returnFocusStep } from '../lib/returnFocus'

/** Devolve o foco à linha do detalhe que fechou, assim que a lista estiver na tela. */
export function useReturnFocus(item: string, listReady: boolean): void {
  const last = useRef('')
  useEffect(() => {
    const step = returnFocusStep(item, listReady, last.current)
    last.current = step.last
    focusItemRow(step.focus, document)
  }, [item, listReady])
}
