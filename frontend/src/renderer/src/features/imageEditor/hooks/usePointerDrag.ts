import { useRef } from 'react'
import type { Point, Size } from '../lib/cropBox'

type DragProps = Pick<
  React.DOMAttributes<HTMLElement>,
  'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel'
>

/** Arrastar uma peça do palco: quanto andou desde o começo, de 0 a 1 do tamanho do palco. */
export function usePointerDrag(stage: Size, onDrag: (delta: Point) => void, onEnd: () => void): DragProps {
  const from = useRef<{ id: number; at: Point } | null>(null)
  const isMine = (e: React.PointerEvent): boolean => from.current?.id === e.pointerId
  const end = (e: React.PointerEvent): void => {
    if (!isMine(e)) return
    from.current = null
    onEnd()
  }
  return {
    onPointerDown: (e) => {
      if (from.current) return
      e.stopPropagation()
      e.currentTarget.setPointerCapture(e.pointerId)
      from.current = { id: e.pointerId, at: { x: e.clientX, y: e.clientY } }
    },
    onPointerMove: (e) => {
      if (!isMine(e) || !from.current) return
      const { at } = from.current
      onDrag({ x: (e.clientX - at.x) / stage.width, y: (e.clientY - at.y) / stage.height })
    },
    onPointerUp: end,
    onPointerCancel: end
  }
}
