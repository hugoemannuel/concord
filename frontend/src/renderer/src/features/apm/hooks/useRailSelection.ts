import { useEffect, useRef, useState } from 'react'
import type { ApmSeries } from '../api/apmTypes'
import type { ApmZoom } from '../lib/apmUrl'
import {
  dragSelection,
  endDrag,
  moveDrag,
  startDrag,
  startEdgeDrag,
  syncDraft,
  type RailDraft,
  type RailDrag
} from '../lib/railDrag'
import {
  indexAt,
  moveEdge,
  selectionOf,
  zoomOf,
  type RailEdge,
  type RailSelection
} from '../lib/timeRail'

/** Pelo teclado, espera a pessoa parar de andar antes de buscar o trecho. */
const KEY_COMMIT_MS = 600

export interface RailControls {
  selection: RailSelection
  /** O ponto embaixo do ponteiro (−1 fora). */
  hover: number
  track: React.RefObject<HTMLDivElement | null>
  trackProps: Pick<
    React.HTMLAttributes<HTMLDivElement>,
    'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onPointerLeave'
  >
  grabEdge: (edge: RailEdge, e: React.PointerEvent) => void
  onEdgeKey: (edge: RailEdge, e: React.KeyboardEvent) => void
  /** Volta ao período todo. */
  clear: () => void
}

const keyOf = (zoom: ApmZoom | null): string => (zoom ? `${zoom.from}/${zoom.to}` : '')

/** Escolher um trecho da linha do tempo: arrastar, tocar ou usar o teclado. */
export function useRailSelection(
  series: ApmSeries,
  zoom: ApmZoom | null,
  onZoom: (zoom: ApmZoom | null) => void
): RailControls {
  const count = series.points.length
  // O rascunho vale até a URL mudar: sem ele, o trecho pularia de volta ao soltar.
  const base = keyOf(zoom)
  const [stored, setDraft] = useState<RailDraft>({ base, selection: null })
  const draft = syncDraft(stored, base)
  if (draft !== stored) setDraft(draft)
  const [hover, setHover] = useState(-1)
  const track = useRef<HTMLDivElement>(null)
  const drag = useRef<RailDrag | null>(null)
  const timer = useRef(0)
  useEffect(() => () => window.clearTimeout(timer.current), [])
  // O teclado escolhe com atraso: até lá a pessoa pode ter trocado de visão.
  const latestZoom = useRef(onZoom)
  useEffect(() => {
    latestZoom.current = onZoom
  })

  const selection = draft.selection ?? selectionOf(series, zoom)
  const show = (next: RailSelection | null): void => {
    if (next) setDraft({ base, selection: next })
  }
  const commit = (next: RailSelection | null): void => {
    window.clearTimeout(timer.current)
    if (!next) return
    const chosen = zoomOf(series, next)
    // O mesmo trecho da URL: ela não vai mudar, então o rascunho sai aqui.
    setDraft({ base, selection: keyOf(chosen) === base ? null : next })
    latestZoom.current(chosen)
  }
  const pointAt = (e: React.PointerEvent): number => {
    const box = track.current?.getBoundingClientRect()
    return box
      ? indexAt((e.clientX + (drag.current?.offset ?? 0) - box.left) / box.width, count)
      : 0
  }
  const begin = (e: React.PointerEvent, next: RailDrag): void => {
    if (e.button !== 0) return
    window.clearTimeout(timer.current)
    track.current?.setPointerCapture(e.pointerId)
    drag.current = next
  }

  const clear = (): void => {
    window.clearTimeout(timer.current)
    setDraft({ base, selection: null })
    onZoom(null)
  }

  return {
    selection,
    clear,
    hover,
    track,
    trackProps: {
      onPointerDown: (e) => begin(e, startDrag(pointAt(e))),
      onPointerMove: (e) => {
        const at = pointAt(e)
        // Arrastando, a linha de leitura mostra o trecho, não o ponto.
        setHover(drag.current ? -1 : at)
        if (!drag.current) return
        drag.current = moveDrag(drag.current, at)
        show(dragSelection(drag.current, at))
      },
      onPointerUp: (e) => {
        if (!drag.current) return
        const next = endDrag(drag.current, pointAt(e), count)
        drag.current = null
        commit(next)
      },
      // O dedo virou rolagem da página: nada foi escolhido.
      onPointerCancel: () => {
        drag.current = null
        setDraft({ base, selection: null })
        setHover(-1)
      },
      onPointerLeave: () => setHover(-1)
    },
    grabEdge: (edge, e) => {
      e.stopPropagation()
      begin(e, startEdgeDrag(edge, selection, e.currentTarget.getBoundingClientRect(), e.clientX))
    },
    onEdgeKey: (edge, e) => {
      const next = e.key === 'Enter' ? selection : moveEdge(selection, edge, e.key, count)
      if (!next) return
      e.preventDefault()
      show(next)
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => commit(next), e.key === 'Enter' ? 0 : KEY_COMMIT_MS)
    }
  }
}
