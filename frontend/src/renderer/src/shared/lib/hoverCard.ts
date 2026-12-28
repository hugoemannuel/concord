// Cartão de explicação que abre no mouse, no foco do teclado ou no toque
// (shared/ui/HoverCard). Puro, sem DOM: o que abre, o que fecha e onde fica.
import { createHoverIntent } from './hoverIntent'
import type { Rect, Size } from './menuPosition'

export interface HoverCardState {
  open: boolean
  /** Aberto por clique, toque ou Enter: só fecha de propósito. */
  pinned: boolean
}

export interface HoverCardController {
  /** O mouse entrou (ou saiu) do gatilho ou do cartão. */
  pointer(inside: boolean): void
  /** O foco do teclado entrou (ou saiu). */
  focus(inside: boolean): void
  /** Clique, toque ou Enter no gatilho: prende aberto; de novo, fecha. */
  toggle(): void
  /** O clique no gatilho fez outra coisa: some com o cartão, se não estiver preso. */
  release(): void
  /** Fecha na hora (Esc, clique fora). */
  close(): void
  /** Cancela o que estiver agendado (ao desmontar). */
  cancel(): void
}

export function createHoverCard({
  openDelay,
  closeDelay,
  onChange
}: {
  openDelay: number
  closeDelay: number
  onChange: (state: HoverCardState) => void
}): HoverCardController {
  let state: HoverCardState = { open: false, pinned: false }
  let pointerInside = false
  let focusInside = false

  const set = (open: boolean, pinned: boolean): void => {
    if (state.open === open && state.pinned === pinned) return
    state = { open, pinned }
    onChange(state)
  }
  const intent = createHoverIntent({ openDelay, closeDelay, onOpenChange: (open) => set(open, false) })
  const settle = (): void => {
    if (state.pinned) return
    if (pointerInside || focusInside) intent.enter()
    else intent.leave()
  }
  const close = (): void => {
    // Fechou de propósito: só reabre com uma entrada nova (mouse ou foco).
    pointerInside = false
    focusInside = false
    intent.cancel()
    set(false, false)
  }

  return {
    pointer: (inside) => {
      pointerInside = inside
      settle()
    },
    focus: (inside) => {
      focusInside = inside
      if (inside && !state.pinned) intent.show()
      else settle()
    },
    toggle: () => {
      if (state.pinned) return close()
      intent.cancel()
      set(true, true)
    },
    release: () => {
      if (!state.pinned) close()
    },
    close,
    cancel: intent.cancel
  }
}

/** Distância entre o gatilho e o cartão, e entre o cartão e a borda da janela. */
const GAP = 8
const MARGIN = 8
/** Janela muito baixa: o cartão rola, mas nunca some. */
const MIN_HEIGHT = 80

export type CardSide = 'right' | 'bottom'

export interface CardPlacement {
  left: number
  width: number
  top?: number
  bottom?: number
  maxHeight: number
}

/** Preso pelo topo, cresce para baixo; preso pelo pé, cresce para cima. */
const growDown = (top: number, view: Size): Pick<CardPlacement, 'top' | 'maxHeight'> => ({
  top,
  maxHeight: Math.max(MIN_HEIGHT, view.height - top - MARGIN)
})
const growUp = (edge: number, view: Size): Pick<CardPlacement, 'bottom' | 'maxHeight'> => ({
  bottom: view.height - edge,
  maxHeight: Math.max(MIN_HEIGHT, edge - MARGIN)
})

/** Ao lado: alinhado ao gatilho e crescendo para onde há mais janela. */
function beside(anchor: Rect, width: number, view: Size): CardPlacement {
  const left = anchor.right + GAP
  const inUpperHalf = anchor.top + anchor.bottom < view.height
  return {
    left,
    width,
    ...(inUpperHalf ? growDown(anchor.top, view) : growUp(anchor.bottom, view))
  }
}

/** Embaixo ou em cima (onde couber mais), sem sair pelos lados. */
function stacked(anchor: Rect, width: number, view: Size): CardPlacement {
  const left = Math.max(MARGIN, Math.min(anchor.left, view.width - width - MARGIN))
  const roomBelow = view.height - anchor.bottom
  return {
    left,
    width,
    ...(roomBelow >= anchor.top
      ? growDown(anchor.bottom + GAP, view)
      : growUp(anchor.top - GAP, view))
  }
}

/**
 * Onde o cartão fica. 'right' abre ao lado (não cobre o que está em volta do
 * gatilho na barra lateral) e, sem espaço, em cima ou embaixo. Não mede o
 * cartão: ele pode crescer (abrir uma dobra) sem sair da janela.
 */
export function cardPlacement(
  anchor: Rect,
  maxWidth: number,
  view: Size,
  side: CardSide = 'right'
): CardPlacement {
  const width = Math.min(maxWidth, view.width - MARGIN * 2)
  const fitsBeside = anchor.right + GAP + width + MARGIN <= view.width
  return side === 'right' && fitsBeside
    ? beside(anchor, width, view)
    : stacked(anchor, width, view)
}
