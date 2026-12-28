import { create } from 'zustand'
import { DRAW_COLORS, type DrawPen, type DrawStroke } from '../lib/drawing'

const NONE: DrawStroke[] = []

interface DrawingState {
  /** Os desenhos de cada transmissão, por quem transmite. */
  strokes: Record<string, DrawStroke[]>
  /** Transmissões com os desenhos escondidos, só para mim. */
  hidden: string[]
  pen: DrawPen
  add: (stroke: DrawStroke) => void
  remove: (sharerId: string, strokeId: string) => void
  clear: (sharerId: string) => void
  toggleHidden: (sharerId: string) => void
  setPen: (change: Partial<DrawPen>) => void
  /** Fica só com as transmissões que ainda estão no ar. */
  prune: (sharerIds: string[]) => void
  reset: () => void
}

/** Os desenhos nas transmissões da chamada. */
export const useDrawingStore = create<DrawingState>()((set) => {
  const change = (sharerId: string, next: (list: DrawStroke[]) => DrawStroke[]): void =>
    set((s) => ({ strokes: { ...s.strokes, [sharerId]: next(s.strokes[sharerId] ?? NONE) } }))
  return {
    strokes: {},
    hidden: [],
    pen: { tool: 'pen', color: DRAW_COLORS[0].value, width: 4 },
    add: (stroke) => change(stroke.sharer_id, (list) => (list.some((s) => s.id === stroke.id) ? list : [...list, stroke])),
    remove: (sharerId, strokeId) => change(sharerId, (list) => list.filter((s) => s.id !== strokeId)),
    clear: (sharerId) => change(sharerId, () => NONE),
    toggleHidden: (id) => set((s) => ({ hidden: s.hidden.includes(id) ? s.hidden.filter((h) => h !== id) : [...s.hidden, id] })),
    setPen: (next) => set((s) => ({ pen: { ...s.pen, ...next } })),
    prune: (ids) =>
      set((s) => ({
        strokes: Object.fromEntries(Object.entries(s.strokes).filter(([id]) => ids.includes(id))),
        hidden: s.hidden.filter((id) => ids.includes(id))
      })),
    reset: () => set({ strokes: {}, hidden: [] })
  }
})

export const strokesOf = (sharerId: string) => (s: DrawingState): DrawStroke[] => s.strokes[sharerId] ?? NONE
/** O que aparece para mim: nada com os desenhos escondidos. */
export const visibleStrokes = (sharerId: string) => (s: DrawingState): DrawStroke[] => (s.hidden.includes(sharerId) ? NONE : strokesOf(sharerId)(s))
