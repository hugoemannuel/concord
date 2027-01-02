/**
 * O Shift está apertado para valer (a barra de ações completa da mensagem)?
 * Não vale enquanto a pessoa digita (o Shift da maiúscula) nem no Shift+clique
 * que estende a seleção de texto, e não fica preso se a janela perder o foco.
 */
export interface ShiftHeld {
  subscribe: (onChange: () => void) => () => void
  isHeld: () => boolean
}

const IDLE = { shift: false, typing: false, selecting: false }

/** Só ouve a janela enquanto alguém assina. */
export function createShiftHeld(target: () => Window): ShiftHeld {
  const listeners = new Set<() => void>()
  let state = IDLE
  let pointer = { x: NaN, y: NaN }
  const isHeld = (): boolean => state.shift && !state.typing && !state.selecting

  const update = (next: Partial<typeof IDLE>): void => {
    const before = isHeld()
    state = { ...state, ...next }
    if (!state.shift) state.selecting = false
    if (isHeld() !== before) listeners.forEach((notify) => notify())
  }

  const onKeyDown = (e: KeyboardEvent): void =>
    update(e.key === 'Shift' ? { shift: true } : { shift: e.shiftKey, typing: true })
  const onKeyUp = (e: KeyboardEvent): void => update({ shift: e.key !== 'Shift' && e.shiftKey })
  const onMouseMove = (e: MouseEvent): void => {
    // A lista andou debaixo do mouse parado: o navegador inventa um movimento no mesmo lugar.
    if (e.screenX === pointer.x && e.screenY === pointer.y) return
    pointer = { x: e.screenX, y: e.screenY }
    // Foi para o mouse: parou de digitar. O evento também diz se o Shift ainda está apertado.
    update({ shift: e.shiftKey, typing: false })
  }
  const onMouseDown = (e: MouseEvent): void => {
    const inToolbar = (e.target as Element | null)?.closest?.('[role="toolbar"]')
    if (e.shiftKey && !inToolbar) update({ selecting: true })
  }
  const onBlur = (): void => update(IDLE)

  const listen = (method: 'addEventListener' | 'removeEventListener'): void => {
    const w = target()
    w[method]('keydown', onKeyDown as EventListener, true)
    w[method]('keyup', onKeyUp as EventListener, true)
    w[method]('mousemove', onMouseMove as EventListener, true)
    w[method]('mousedown', onMouseDown as EventListener, true)
    w[method]('blur', onBlur)
  }

  return {
    subscribe: (onChange) => {
      if (listeners.size === 0) listen('addEventListener')
      listeners.add(onChange)
      return () => {
        listeners.delete(onChange)
        if (listeners.size > 0) return
        listen('removeEventListener')
        state = IDLE
      }
    },
    isHeld
  }
}
