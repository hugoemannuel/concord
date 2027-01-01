import { useRef } from 'react'
import type { GestureResponderEvent, ViewProps } from 'react-native'
import type { Box, Point } from '../lib/cropBox'
import type { PlacedLayer } from '../lib/layers'
import { gestureItem, isTap, regrip, type Finger, type ItemGesture } from '../lib/placing'
import type { Viewport } from '../lib/viewport'

interface Options {
  viewport: Viewport
  bounds: Box
  /** A peça embaixo do dedo (ponto no palco); null = nenhuma. */
  grab: (at: Point) => PlacedLayer | null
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

type Handlers = Pick<ViewProps, 'onStartShouldSetResponder' | 'onMoveShouldSetResponder' | 'onResponderTerminationRequest' | 'onResponderGrant' | 'onResponderMove' | 'onResponderRelease' | 'onResponderTerminate'>

const fingersOf = ({ nativeEvent }: GestureResponderEvent): Finger[] =>
  nativeEvent.touches.map((t) => ({ id: t.identifier, from: { x: t.pageX, y: t.pageY }, to: { x: t.pageX, y: t.pageY } }))

const sameFingers = (a: Finger[], b: Finger[]): boolean => a.length === b.length && a.every((f, i) => f.id === b[i].id)

/** Os dedos numa peça: um arrasta, dois aumentam e giram. Pôr ou tirar um dedo recomeça a conta dali. */
export function useItemGesture({ viewport, bounds, grab, onDrag, onDrop, onTap }: Options): Handlers {
  const holding = useRef<Holding | null>(null)

  const start = (e: GestureResponderEvent): void => {
    const item = grab({ x: e.nativeEvent.locationX, y: e.nativeEvent.locationY })
    holding.current = item && { gesture: { base: item, pivot: null, fingers: fingersOf(e) }, now: item, dragged: false }
  }

  const move = (e: GestureResponderEvent): void => {
    const h = holding.current
    if (!h) return
    const touching = fingersOf(e)
    if (!sameFingers(h.gesture.fingers, touching)) h.gesture = regrip(h.gesture, h.now, touching)
    h.gesture.fingers = h.gesture.fingers.map((f, i) => ({ ...f, to: touching[i].to }))
    h.dragged ||= !isTap(h.gesture.fingers)
    if (!h.dragged) return
    h.now = gestureItem(h.gesture, viewport, bounds)
    onDrag(h.now)
  }

  const end = (): void => {
    const h = holding.current
    holding.current = null
    if (!h) return
    if (h.dragged) onDrop()
    else onTap(h.now)
  }

  return {
    onStartShouldSetResponder: () => true,
    onMoveShouldSetResponder: () => true,
    onResponderTerminationRequest: () => false,
    onResponderGrant: (e) => {
      start(e)
      return true
    },
    onResponderMove: move,
    onResponderRelease: end,
    onResponderTerminate: end
  }
}
