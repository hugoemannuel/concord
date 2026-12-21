import { useState } from 'react'
import { toggleReactionPicker, type ReactionPickerState } from '../lib/reactionPicker'

export interface ReactionPicker {
  open: boolean
  /** Aberto pelo botão de super reação. */
  isSuper: boolean
  /** Botão que abriu o seletor; null = a barra de ações (o seletor fica no canto da linha). */
  anchor: HTMLElement | null
  /** Abre pelo gatilho `anchor` (sem ele, no canto da linha) ou fecha se já aberto. */
  toggle: (anchor?: HTMLElement | null, isSuper?: boolean) => void
  close: () => void
}

/** Estado do seletor de emoji das reações, com a âncora de quem o abriu. */
export function useReactionPicker(): ReactionPicker {
  const [state, setState] = useState<ReactionPickerState<HTMLElement>>(null)
  return {
    open: state !== null,
    isSuper: state?.isSuper ?? false,
    anchor: state?.anchor ?? null,
    toggle: (anchor, isSuper) =>
      setState((prev) => toggleReactionPicker(prev, anchor ?? null, isSuper)),
    close: () => setState(null)
  }
}
