import type { DismissReason } from './dismiss'
import { createPinnablePanel, type PanelState } from './pinnablePanel'

type FocusLeave = { relatedTarget: EventTarget | null; currentTarget: Element }

/** Liga um `createPinnablePanel` ao elemento que contém o botão (primeiro) e o painel (`dialog`). */
export interface PinnableHost {
  /** O elemento na tela; null = saiu. */
  attach: (element: HTMLElement | null) => void
  /** Mouse e foco: vão no elemento. */
  events: {
    onMouseEnter: () => void
    onMouseLeave: () => void
    onFocus: (event: { target: EventTarget }) => void
    onBlur: (event: FocusLeave) => void
  }
  /** Esc com o foco dentro: só enquanto o painel aparece, senão engoliria o Esc dos outros. */
  onKeyDown: (event: { key: string; stopPropagation: () => void }) => void
  contains: (target: Node) => boolean
  /** Clique no botão. */
  press: () => void
  /** Leva o foco à primeira ação do painel. */
  focusPanel: () => void
  /** Fecha e devolve o foco ao botão. */
  dismiss: () => void
  /** Para o `useDismiss`: o clique fora não rouba o foco. */
  dismissed: (reason: DismissReason) => void
  close: () => void
}

export function createPinnableHost(options: {
  delay: number
  onChange: (state: PanelState) => void
}): PinnableHost {
  const panel = createPinnablePanel(options)
  let root: HTMLElement | null = null
  const focus = (selector: string): void => root?.querySelector<HTMLElement>(selector)?.focus()

  /** O foco vai antes: o painel some com ele dentro, e o foco no botão reabriria. */
  const dismiss = (): void => {
    focus('button')
    panel.close()
  }

  return {
    attach: (element) => {
      root = element
    },
    events: {
      onMouseEnter: () => panel.pointer(true),
      onMouseLeave: () => panel.pointer(false),
      onFocus: (event) => panel.focus((event.target as Element).matches(':focus-visible')),
      onBlur: ({ relatedTarget, currentTarget }) => {
        const next = relatedTarget as Node | null
        if (!currentTarget.contains(next)) panel.blur(next !== null)
      }
    },
    onKeyDown: (event) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      dismiss()
    },
    contains: (target) => root?.contains(target) ?? false,
    press: panel.press,
    focusPanel: () => focus('[role=dialog] button'),
    dismiss,
    dismissed: (reason) => (reason === 'escape' ? dismiss() : panel.close()),
    close: panel.close
  }
}
