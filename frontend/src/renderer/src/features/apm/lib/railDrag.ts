// Arrastar na linha do tempo: um trecho novo ou uma das pontas. Puro (o ponteiro
// fica em hooks/useRailSelection).
import { between, pickAround, type RailEdge, type RailSelection } from './timeRail'

export interface RailDrag {
  /** O lado parado do trecho. */
  anchor: number
  /** Onde o ponteiro começou. */
  from: number
  moved: boolean
  /** Pegou uma das pontas (e não o meio da linha). */
  edge: boolean
  /** Da borda do trecho até o ponteiro, em px: a ponta não pula ao ser pega. */
  offset: number
}

export const startDrag = (at: number): RailDrag => ({
  anchor: at,
  from: at,
  moved: false,
  edge: false,
  offset: 0
})

/** Pegou uma ponta: o outro lado do trecho fica parado. */
export function startEdgeDrag(
  edge: RailEdge,
  { start, end }: RailSelection,
  handle: { left: number; right: number },
  clientX: number
): RailDrag {
  // As pontas ficam do lado de fora: a do começo termina na borda, a do fim começa nela.
  return edge === 'start'
    ? { anchor: end, from: start, moved: false, edge: true, offset: handle.right - clientX }
    : { anchor: start, from: end, moved: false, edge: true, offset: handle.left - 1 - clientX }
}

export const moveDrag = (drag: RailDrag, at: number): RailDrag => ({
  ...drag,
  moved: drag.moved || at !== drag.from
})

/** O trecho durante o arraste; null enquanto o ponteiro não saiu do lugar. */
export const dragSelection = (drag: RailDrag, at: number): RailSelection | null =>
  drag.moved ? between(drag.anchor, at) : null

/** Soltou: o trecho arrastado, um pedaço em volta do toque, ou nada (só tocou numa ponta). */
export function endDrag(drag: RailDrag, at: number, count: number): RailSelection | null {
  if (drag.moved) return between(drag.anchor, at)
  return drag.edge ? null : pickAround(at, count)
}

/** O trecho que a pessoa está escolhendo, até a URL ficar sabendo. */
export interface RailDraft {
  /** A URL de quando a escolha começou. */
  base: string
  selection: RailSelection | null
}

/** A URL mudou (escolheu, limpou, voltou): o rascunho não vale mais, nem se ela voltar a ser a de antes. */
export const syncDraft = (draft: RailDraft, base: string): RailDraft =>
  draft.base === base ? draft : { base, selection: null }
