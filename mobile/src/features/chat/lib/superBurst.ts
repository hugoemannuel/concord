// Porte do desktop (features/chat/lib/superBurst): para onde vai cada pedaço da animação da super reação.

/** Tempo em cena (a animação acaba um pouco antes). */
export const SUPER_BURST_MS = 1500

/** Quantas cópias pequenas voam em volta do emoji grande. */
const PIECES = 10

export interface BurstPiece {
  /** Destino, em dp a partir do chip. */
  x: number
  y: number
  size: number
  /** Giro no fim, em graus. */
  turn: number
  /** Quando o pedaço sai, de 0 a 1 da animação. */
  start: number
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
      turn: (far ? 1 : -1) * (20 + i * 6),
      start: (i % 3) * 0.04
    }
  })
}

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** O chip está dentro da área do chat? Mensagem rolada para fora não anima. */
export const burstVisible = (origin: { x: number; y: number }, area: Box): boolean =>
  origin.x >= area.x && origin.x <= area.x + area.width && origin.y >= area.y && origin.y <= area.y + area.height
