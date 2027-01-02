import { useEffect, useEffectEvent, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react'
import type { Point } from '../lib/liveSize'
import { ResizeDrag } from '../lib/resizeDrag'

export interface ResizeActions {
  /** Ao apertar: devolve a conta do tamanho com o ponteiro em cada lugar. */
  begin: (from: Point, handle: HTMLElement) => (p: Point) => number
  /** Arrastando: mostrar já, sem guardar. */
  preview: (size: number, handle: HTMLElement) => void
  /** Soltou (ou tecla): guardar. */
  commit: (size: number, handle: HTMLElement) => void
  /** O sistema cancelou o gesto ou a alça saiu da tela (pode já estar fora do DOM): volta ao que era. */
  cancel: (handle: HTMLElement) => void
  /** Duplo clique ou Enter: o tamanho padrão. */
  reset: () => void
  /** Setas, Home e End; null = a tecla não é com a alça. */
  keyStep: (key: string, handle: HTMLElement) => number | null
}

type Handlers = {
  [K in 'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onLostPointerCapture']: (
    e: PointerEvent<HTMLElement>
  ) => void
} & {
  onClick: (e: MouseEvent<HTMLElement>) => void
  onDoubleClick: (e: MouseEvent<HTMLElement>) => void
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void
}

const pointOf = (e: PointerEvent<HTMLElement>): Point => ({ x: e.clientX, y: e.clientY })

/**
 * Alça de mudar tamanho: arrastar (mouse, caneta ou dedo), duplo clique e
 * teclado. Nada passa para o que está atrás (o clique que abre a live em foco,
 * o arrasto da miniatura, as setas que trocam de live). `active` = a alça está na
 * tela: se ela some no meio do arrasto (a live acabou), ele é desfeito, senão a
 * próxima alça o continuaria só com o mouse passando.
 */
export function useResizeGesture(actions: ResizeActions, active = true): Handlers {
  const [drag] = useState(() => new ResizeDrag())
  const held = useRef<HTMLElement | null>(null)

  const abandon = useEffectEvent(() => {
    if (drag.abandon() && held.current) actions.cancel(held.current)
    held.current = null
  })
  useEffect(() => (active ? () => abandon() : undefined), [active])

  const finish = (e: PointerEvent<HTMLElement>): void => {
    const size = drag.end(e.pointerId)
    if (size !== null) actions.commit(size, e.currentTarget)
  }

  return {
    onPointerDown: (e) => {
      e.stopPropagation()
      if (e.button !== 0) return
      const handle = e.currentTarget
      if (drag.down(e.pointerId, pointOf(e), actions.begin(pointOf(e), handle))) {
        held.current = handle
        handle.setPointerCapture(e.pointerId)
      }
    },
    onPointerMove: (e) => {
      const size = drag.move(e.pointerId, pointOf(e))
      if (size !== null) actions.preview(size, e.currentTarget)
    },
    onPointerUp: finish,
    onLostPointerCapture: finish,
    onPointerCancel: (e) => {
      if (drag.end(e.pointerId) !== null) actions.cancel(e.currentTarget)
    },
    onClick: (e) => e.stopPropagation(),
    onDoubleClick: (e) => {
      e.stopPropagation()
      actions.reset()
    },
    onKeyDown: (e) => {
      const size = actions.keyStep(e.key, e.currentTarget)
      if (size === null && e.key !== 'Enter') return
      e.preventDefault()
      e.stopPropagation()
      if (size === null) actions.reset()
      else actions.commit(size, e.currentTarget)
    }
  }
}
