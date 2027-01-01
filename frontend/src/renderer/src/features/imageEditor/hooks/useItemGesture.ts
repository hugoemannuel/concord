import { useRef } from 'react'
import type { Box, Point } from '../lib/cropBox'
import type { PlacedLayer } from '../lib/layers'
import { gestureItem, isTap, regrip, type Finger, type ItemGesture } from '../lib/placing'
import type { Viewport } from '../lib/viewport'

/** O que o ponteiro pegou ao encostar. */
export interface Grabbed {
  item: PlacedLayer
  /** Pegou a alça: o centro da peça no palco. */
  pivot: Point | null
}

interface Options {
  viewport: Viewport
  bounds: Box
  /** O que há embaixo do ponteiro; null = nada. */
  grab: (e: React.PointerEvent) => Grabbed | null
  onDrag: (item: PlacedLayer) => void
  /** Soltou depois de arrastar. */
  onDrop: () => void
  /** Encostou e soltou sem mexer. */
  onTap: (item: PlacedLayer) => void
}

interface Holding {
  gesture: ItemGesture
  now: PlacedLayer
  dragged: boolean
}

type Handlers = Pick<React.DOMAttributes<HTMLElement>, 'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel'>

const pointIn = (e: React.PointerEvent): Point => {
  const { left, top } = e.currentTarget.getBoundingClientRect()
  return { x: e.clientX - left, y: e.clientY - top }
}

/** Mouse, caneta e dedos numa peça: um arrasta, dois aumentam e giram. */
export function useItemGesture({ viewport, bounds, grab, onDrag, onDrop, onTap }: Options): Handlers {
  const holding = useRef<Holding | null>(null)
  const refinger = (h: Holding, fingers: Finger[]): void => {
    h.gesture = regrip(h.gesture, h.now, fingers)
  }

  const onPointerDown = (e: React.PointerEvent<HTMLElement>): void => {
    const at = pointIn(e)
    const finger: Finger = { id: e.pointerId, from: at, to: at }
    if (!holding.current) {
      const grabbed = grab(e)
      if (!grabbed) return
      const gesture = { base: grabbed.item, pivot: grabbed.pivot, fingers: [] }
      holding.current = { gesture, now: grabbed.item, dragged: false }
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    refinger(holding.current, [...holding.current.gesture.fingers, finger])
  }

  const onPointerMove = (e: React.PointerEvent<HTMLElement>): void => {
    const h = holding.current
    if (!h) return
    const to = pointIn(e)
    h.gesture.fingers = h.gesture.fingers.map((f) => (f.id === e.pointerId ? { ...f, to } : f))
    h.dragged ||= !isTap(h.gesture.fingers)
    if (!h.dragged) return
    h.now = gestureItem(h.gesture, viewport, bounds)
    onDrag(h.now)
  }

  const onPointerUp = (e: React.PointerEvent<HTMLElement>): void => {
    const h = holding.current
    if (!h) return
    const left = h.gesture.fingers.filter((f) => f.id !== e.pointerId)
    if (left.length > 0) return refinger(h, left)
    holding.current = null
    if (h.dragged) onDrop()
    else onTap(h.now)
  }

  return { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp }
}
