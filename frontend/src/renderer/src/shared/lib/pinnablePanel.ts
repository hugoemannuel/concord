import { createHoverIntent } from './hoverIntent'

/** Fechado; espiando (mouse por cima ou foco do teclado); fixado por um clique. */
export type PanelState = 'closed' | 'peek' | 'pinned'

export interface PinnablePanel {
  /** O mouse entrou (true) ou saiu. */
  pointer(inside: boolean): void
  /** O foco entrou; `byKeyboard`: pelo teclado, e não por um clique. */
  focus(byKeyboard: boolean): void
  /** O foco saiu; `elsewhere`: foi para outro elemento da página, e não para lugar nenhum. */
  blur(elsewhere: boolean): void
  /** Clique no botão: fixa, ou fecha se já estava fixado. */
  press(): void
  /** Fecha na hora (Esc, clique fora, ação escolhida). */
  close(): void
}

/**
 * Painel de um botão que abre ao passar o mouse e também fica aberto com um clique, o único
 * jeito no toque. Fixado, só fecha por `press`, `close` ou quando o foco segue adiante.
 */
export function createPinnablePanel({
  delay,
  onChange
}: {
  delay: number
  onChange: (state: PanelState) => void
}): PinnablePanel {
  let state: PanelState = 'closed'
  // Mouse e foco de teclado mantêm o painel espiando. Foco por clique não: senão ele ficaria
  // aberto depois que o mouse sai.
  let pointerInside = false
  let keyboardFocus = false

  const set = (next: PanelState): void => {
    if (next === state) return
    state = next
    onChange(next)
  }
  const hover = createHoverIntent({
    openDelay: delay,
    closeDelay: delay,
    onOpenChange: (open) => {
      if (state !== 'pinned') set(open ? 'peek' : 'closed')
    }
  })
  const settle = (): void => {
    if (pointerInside || keyboardFocus) hover.enter()
    else hover.leave()
  }
  const pin = (): void => {
    hover.cancel()
    set('pinned')
  }
  /** Esquece o mouse: o painel some debaixo dele, e a saída pode nunca ser avisada. */
  const close = (): void => {
    hover.cancel()
    pointerInside = false
    keyboardFocus = false
    set('closed')
  }

  return {
    pointer: (inside) => {
      pointerInside = inside
      settle()
    },
    focus: (byKeyboard) => {
      keyboardFocus = byKeyboard
      if (byKeyboard) hover.show()
      else settle()
    },
    blur: (elsewhere) => {
      keyboardFocus = false
      if (state === 'pinned' && elsewhere) close()
      else settle()
    },
    press: () => (state === 'pinned' ? close() : pin()),
    close
  }
}
