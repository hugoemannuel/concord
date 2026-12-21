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

const contains = (box: Box, p: Point): boolean =>
  p.x >= box.left && p.x <= box.right && p.y >= box.top && p.y <= box.bottom

/** O meio do chip, se ele está à vista em tudo que o recorta (a lista, a janela). */
export function visibleCenter(chip: Box, clips: Box[]): Point | null {
  const center = { x: (chip.left + chip.right) / 2, y: (chip.top + chip.bottom) / 2 }
  return clips.every((clip) => contains(clip, center)) ? center : null
}

/** Os elementos que recortam `el`: os ancestrais que rolam ou escondem o que passa. */
function clippingBoxes(el: Element): Box[] {
  const boxes: Box[] = [{ left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight }]
  for (let parent = el.parentElement; parent; parent = parent.parentElement) {
    if (getComputedStyle(parent).overflowY !== 'visible') boxes.push(parent.getBoundingClientRect())
  }
  return boxes
}

/** Onde a animação nasce: o chip do emoji na linha da mensagem; null se não está à vista. */
export function burstOrigin(messageId: string, emoji: string): Point | null {
  const row = document.getElementById(`msg-${messageId}`)
  const chips = [...(row?.querySelectorAll<HTMLElement>('[data-reaction]') ?? [])]
  const chip = chips.find((el) => el.dataset.reaction === emoji)
  return chip ? visibleCenter(chip.getBoundingClientRect(), clippingBoxes(chip)) : null
}
