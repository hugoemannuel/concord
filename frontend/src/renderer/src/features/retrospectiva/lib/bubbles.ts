export interface Bubble {
  /** Posição e tamanho em % da pilha; o CSS converte. */
  x: number
  y: number
  size: number
  tilt: number
  color: 'creme' | 'violeta' | 'coral' | 'noite'
  side: 'esq' | 'dir'
}

const COLORS: Bubble['color'][] = ['violeta', 'creme', 'coral', 'noite', 'creme', 'violeta', 'noite']
const MIN = 7
const MAX = 34

/** Sorteio fixo: a mesma pilha a cada abertura. */
const noise = (n: number): number => {
  const v = Math.sin(n * 127.1 + 11.7) * 43758.5453
  return v - Math.floor(v)
}

/** Os balões que caem e se amontoam: mais mensagens, pilha maior (devagar: 10 vezes mais dá uns 10 balões). */
export function bubblesFor(total: number): Bubble[] {
  const n = Math.min(MAX, Math.max(MIN, Math.round(MIN + Math.log10(total) * 9)))
  return Array.from({ length: n }, (_, i) => {
    // De baixo para cima, em fileiras de cinco, cada vez mais no meio.
    const row = Math.floor(i / 5)
    const spread = 100 - row * 7
    return {
      x: 50 + ((i % 5) / 4 - 0.5) * spread + (noise(i) - 0.5) * 12,
      y: row * 13 + noise(i + 50) * 7,
      size: 17 + noise(i + 100) * 13,
      tilt: (noise(i + 150) - 0.5) * 26,
      color: COLORS[i % COLORS.length],
      side: noise(i + 200) > 0.5 ? 'dir' : 'esq'
    }
  })
}
