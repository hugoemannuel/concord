// A animação da super reação: de onde nasce e para onde vai cada pedaço.

/** Tempo em cena (a animação do CSS acaba um pouco antes). */
export const SUPER_BURST_MS = 1500

/** Quantas cópias pequenas voam em volta do emoji grande. */
const PIECES = 10

export interface BurstPiece {
  /** Destino, em px a partir do chip. */
  x: number
  y: number
  /** Tamanho em px. */
  size: number
  /** Giro no fim, em graus. */
  turn: number
  delayMs: number
}

/** Os pedaços abrem em roda, puxados para cima, com tamanho e distância alternados. */
export function burstPieces(count = PIECES): BurstPiece[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * 2 * Math.PI - Math.PI / 2
    const far = i % 2 === 0
    const reach = far ? 84 : 56
    return {
      x: Math.round(Math.cos(angle) * reach),
      y: Math.round(Math.sin(angle) * reach - 24),
      size: far ? 22 : 16,
      turn: (i % 2 === 0 ? 1 : -1) * (20 + i * 6),
      delayMs: (i % 3) * 40
    }
  })
}

export interface Point {
  x: number
  y: number
}

interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

/**
 * Quanto o chip pode passar da borda da lista e a animação ainda valer: na
 * última mensagem, o primeiro chip nasce logo abaixo da dobra.
 */
const EDGE_SLACK_PX = 48

const intersection = (boxes: Box[]): Box => ({
  left: Math.max(...boxes.map((b) => b.left)),
  top: Math.max(...boxes.map((b) => b.top)),
  right: Math.min(...boxes.map((b) => b.right)),
  bottom: Math.min(...boxes.map((b) => b.bottom))
})

const isEmpty = (box: Box): boolean => box.right <= box.left || box.bottom <= box.top

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max)

/**
 * De onde a animação nasce: o meio do chip, puxado para dentro do que está à
 * vista. Mensagem fora da área visível, ou chip longe dela: null.
 */
export function burstPoint(chip: Box, message: Box, clips: Box[]): Point | null {
  const view = intersection(clips)
  if (isEmpty(intersection([view, message]))) return null
  const x = (chip.left + chip.right) / 2
  const y = (chip.top + chip.bottom) / 2
  const at = { x: clamp(x, view.left, view.right), y: clamp(y, view.top, view.bottom) }
  return Math.hypot(at.x - x, at.y - y) <= EDGE_SLACK_PX ? at : null
}

/** Os elementos que recortam `el`: os ancestrais que rolam ou escondem o que passa. */
function clippingBoxes(el: Element): Box[] {
  const boxes: Box[] = [{ left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight }]
  for (let parent = el.parentElement; parent; parent = parent.parentElement) {
    if (getComputedStyle(parent).overflowY !== 'visible') boxes.push(parent.getBoundingClientRect())
  }
  return boxes
}

/** Onde a animação nasce: o chip do emoji na linha da mensagem; null se ela não está à vista. */
export function burstOrigin(messageId: string, emoji: string): Point | null {
  const row = document.getElementById(`msg-${messageId}`)
  if (!row) return null
  const chips = [...row.querySelectorAll<HTMLElement>('[data-reaction]')]
  const chip = chips.find((el) => el.dataset.reaction === emoji)
  if (!chip) return null
  return burstPoint(chip.getBoundingClientRect(), row.getBoundingClientRect(), clippingBoxes(chip))
}
