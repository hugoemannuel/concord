import { useRef } from 'react'
import type { EditHistory } from '../hooks/useEditHistory'
import type { Point } from '../lib/cropBox'
import { extendStroke, type Pen } from '../lib/strokes'
import { toImagePoint, type Viewport } from '../lib/viewport'

/** Inclusive os movimentos que o navegador juntou num evento só (nem todo navegador conta). */
function eventsOf(e: React.PointerEvent): { clientX: number; clientY: number }[] {
  const joined = e.nativeEvent.getCoalescedEvents?.()
  return joined?.length ? joined : [e]
}

function pointsOf(e: React.PointerEvent, viewport: Viewport): Point[] {
  const { left, top } = e.currentTarget.getBoundingClientRect()
  return eventsOf(e).map((p) => toImagePoint(viewport, { x: p.clientX - left, y: p.clientY - top }))
}

/** Onde a mão, a caneta ou o mouse riscam a foto. */
function PenSurface({ viewport, history, pen }: { viewport: Viewport; history: EditHistory; pen: Pen }): React.JSX.Element {
  const stroke = useRef<{ id: number; points: Point[] } | null>(null)
  const { now, preview, settle } = history
  const draw = (e: React.PointerEvent): void => {
    if (stroke.current?.id !== e.pointerId) return
    const points = pointsOf(e, viewport).reduce(extendStroke, stroke.current.points)
    stroke.current.points = points
    preview({ ...now, layers: [...now.layers, { kind: 'stroke', ...pen, points }] })
  }
  const end = (e: React.PointerEvent): void => {
    if (stroke.current?.id !== e.pointerId) return
    stroke.current = null
    settle()
  }
  return (
    <div
      data-testid="area-de-risco"
      className="absolute inset-0 cursor-crosshair touch-none"
      onPointerDown={(e) => {
        if (stroke.current) return
        e.currentTarget.setPointerCapture(e.pointerId)
        stroke.current = { id: e.pointerId, points: [] }
        draw(e)
      }}
      onPointerMove={draw}
      onPointerUp={end}
      onPointerCancel={end}
    />
  )
}

export default PenSurface
