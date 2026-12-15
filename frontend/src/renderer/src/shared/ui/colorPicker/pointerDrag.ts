import type { PointerEvent } from 'react'

type Rect = { left: number; top: number; width: number; height: number }

/**
 * Arrastar com mouse, caneta ou dedo: o ponto vai para `onPoint` no toque e
 * enquanto segura (o ponteiro fica preso no elemento até soltar).
 */
export function dragHandlers(onPoint: (x: number, y: number, rect: Rect) => void): {
  onPointerDown: (e: PointerEvent<HTMLElement>) => void
  onPointerMove: (e: PointerEvent<HTMLElement>) => void
} {
  const report = (e: PointerEvent<HTMLElement>): void =>
    onPoint(e.clientX, e.clientY, e.currentTarget.getBoundingClientRect())
  return {
    onPointerDown: (e) => {
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      e.currentTarget.focus()
      report(e)
    },
    onPointerMove: (e) => {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) report(e)
    }
  }
}
