import { useEffect, useRef, useState, type ComponentRef, type RefObject } from 'react'
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollView, View } from 'react-native'
import { useSharedValue, type SharedValue } from 'react-native-reanimated'
import { dragTo, edgeScroll, startDrag, type ReorderRow, type RowDrag } from '../lib/reorderRows'

export const ROW_HEIGHT = 52
const TICK_MS = 16

/** Quanto o dedo andou desde que pegou a linha e onde ele está na tela. */
export interface FingerMove {
  translationY: number
  absoluteY: number
}

export interface RowDragApi {
  drag: RowDrag | null
  /** O topo da linha arrastada, a partir do topo da lista. */
  fingerTop: SharedValue<number>
  scroll: RefObject<ComponentRef<typeof ScrollView> | null>
  /** A moldura da lista, para saber quando o dedo chega na borda. */
  frame: RefObject<ComponentRef<typeof View> | null>
  onScroll: (event: NativeSyntheticEvent<NativeScrollEvent>) => void
  start: (id: string) => void
  move: (finger: FingerMove) => void
  /** Solta: devolve onde a linha caiu. */
  finish: () => RowDrag | null
}

/** O que o dedo muda sem redesenhar a lista. */
interface Track {
  drag: RowDrag | null
  startTop: number
  startOffset: number
  offset: number
  finger: FingerMove | null
  frameTop: number
  frameHeight: number
}

/** Arrastar uma linha de altura fixa numa lista que rola; perto da borda, a lista anda junto. */
export function useRowDrag(rows: ReorderRow[]): RowDragApi {
  const [drag, setDrag] = useState<RowDrag | null>(null)
  const fingerTop = useSharedValue(0)
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null)
  const frame = useRef<ComponentRef<typeof View>>(null)
  const track = useRef<Track>({ drag: null, startTop: 0, startOffset: 0, offset: 0, finger: null, frameTop: 0, frameHeight: 0 })
  const timer = useRef<ReturnType<typeof setInterval> | null>(null)
  const stopTimer = (): void => {
    if (timer.current) clearInterval(timer.current)
    timer.current = null
  }
  useEffect(() => stopTimer, [])

  const place = (): void => {
    const now = track.current
    if (!now.drag) return
    const top = now.startTop + (now.finger?.translationY ?? 0) + now.offset - now.startOffset
    fingerTop.value = top
    const next = dragTo(rows, now.drag, top + ROW_HEIGHT / 2, ROW_HEIGHT)
    if (next === now.drag) return
    now.drag = next
    setDrag(next)
  }
  const tick = (): void => {
    const { finger, frameTop, frameHeight, offset } = track.current
    const step = finger ? edgeScroll(finger.absoluteY - frameTop, frameHeight) : 0
    if (step !== 0) scroll.current?.scrollTo({ y: Math.max(0, offset + step), animated: false })
  }

  return {
    drag,
    fingerTop,
    scroll,
    frame,
    onScroll: ({ nativeEvent }) => {
      track.current.offset = nativeEvent.contentOffset.y
      place()
    },
    start: (id) => {
      const now = track.current
      frame.current?.measureInWindow((_x, frameTop, _width, frameHeight) => Object.assign(now, { frameTop, frameHeight }))
      Object.assign(now, { drag: startDrag(rows, id), startTop: rows.findIndex((r) => r.id === id) * ROW_HEIGHT, startOffset: now.offset, finger: null })
      place()
      setDrag(now.drag)
      stopTimer()
      timer.current = setInterval(tick, TICK_MS)
    },
    move: (finger) => {
      track.current.finger = finger
      place()
    },
    finish: () => {
      stopTimer()
      const landed = track.current.drag
      track.current.drag = null
      setDrag(null)
      return landed
    }
  }
}
