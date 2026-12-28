import { useLayoutEffect, useRef, useState } from 'react'
import { AccessibilityInfo, type LayoutRectangle } from 'react-native'
import { usePanGesture } from 'react-native-gesture-handler'
import { useSharedValue } from 'react-native-reanimated'
import { useStableCallback } from '../../../shared/hooks/useStableCallback'
import { createRailAutoScroll } from '../lib/railAutoScroll'
import { createRailDragSession, type RailDrag } from '../lib/railDragSession'
import { RAIL_ICON, railRects, type RailBox } from '../lib/railRects'
import type { RailDragSource } from '../lib/serverRailDrop'
import type { RailLayoutItem } from '../lib/serverRailLayout'
import { useServerLayoutStore } from '../store/serverLayoutStore'
import type { RailScroller } from './useRailScroller'

/** Segurar por este tempo pega o ícone; menos que isso, arrastar rola o trilho. */
const HOLD_MS = 280

interface RailDragOptions {
  /** O trilho como está na tela. */
  items: RailLayoutItem[]
  scroller?: RailScroller
  /** Segurou sem arrastar: o menu. */
  onHold: (source: RailDragSource) => void
}

/** Segurar e arrastar servidores e pastas do trilho para mudar a ordem (como no desktop e no Discord). */
export function useRailDrag({ items, scroller, onHold }: RailDragOptions) {
  const [drag, setDrag] = useState<RailDrag | null>(null)
  const boxes = useRef(new Map<string, RailBox>())
  const latest = useRef({ items, onHold, scroller })
  useLayoutEffect(() => {
    latest.current = { items, onHold, scroller }
  })
  // O ícone que segue o dedo.
  const ghostY = useSharedValue(0)
  const [parts] = useState(() => {
    const list = { top: 0 }
    const finger = { x: 0, y: 0 }
    const session = createRailDragSession({
      items: () => latest.current.items,
      rects: () => railRects(latest.current.items, boxes.current, useServerLayoutStore.getState().collapsedFolders),
      onChange: setDrag,
      onDrop: (next, announcement) => {
        void useServerLayoutStore.getState().save(next)
        AccessibilityInfo.announceForAccessibility(announcement)
      },
      onHold: (source) => latest.current.onHold(source)
    })
    const place = (y: number, x: number): void => {
      Object.assign(finger, { x, y })
      ghostY.value = y - RAIL_ICON / 2
    }
    const auto = createRailAutoScroll({
      viewport: () => latest.current.scroller?.viewport.current ?? { offset: 0, max: 0, height: 0 },
      scrollTo: (offset) => latest.current.scroller?.scrollTo(offset),
      onScrolled: (delta) => {
        place(finger.y + delta, finger.x)
        session.move(finger.y, finger.x)
      }
    })
    return { list, session, auto, place }
  })
  const { list, session, auto, place } = parts

  const gesture = usePanGesture({
    runOnJS: true,
    testID: 'trilho-arrastar',
    maxPointers: 1,
    activateAfterLongPress: HOLD_MS,
    onActivate: (e) => {
      place(e.y, e.x)
      session.start(e.y)
    },
    onUpdate: (e) => {
      place(e.y, e.x)
      session.move(e.y, e.x)
      auto.follow(e.y + list.top - (latest.current.scroller?.viewport.current.offset ?? 0))
    },
    onDeactivate: (e) => {
      auto.stop()
      if (e.canceled) session.cancel()
      else session.end()
    },
    onFinalize: () => {
      auto.stop()
      session.cancel()
    }
  })

  return {
    gesture,
    drag,
    ghostY,
    /** Onde a lista dos servidores começa no trilho. */
    onListLayout: (box: LayoutRectangle): void => void (list.top = box.y),
    /** Guarda onde cada item está. */
    measure: useStableCallback((id: string, { y, height }: LayoutRectangle) => void boxes.current.set(id, { y, height }))
  }
}
