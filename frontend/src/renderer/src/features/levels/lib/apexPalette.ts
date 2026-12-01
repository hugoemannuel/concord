/**
 * As nove cores dos marcos (10 a 90), na ordem dos marcos, com a escura de
 * cada uma, e o arco-íris da coroação montado com elas em ordem de matiz
 * (nunca uma sopa de cores).
 */

export interface WorldTone {
  /** Cor do marco (a da faixa). */
  color: string
  /** Escura do marco. */
  deep: string
  /** Clara (brilho, borda acesa). */
  light: string
}

export const TONES: readonly WorldTone[] = [
  { color: '#c9d1dc', deep: '#3b4250', light: '#f4f7fb' }, // 10 · prata
  { color: '#f5c542', deep: '#5a3a06', light: '#fff1b8' }, // 20 · ouro
  { color: '#34d399', deep: '#053b2a', light: '#c9fbe4' }, // 30 · esmeralda
  { color: '#60a5fa', deep: '#0b2357', light: '#d6e8ff' }, // 40 · safira
  { color: '#c084fc', deep: '#3b0f66', light: '#f0dcff' }, // 50 · ametista
  { color: '#f87171', deep: '#5c0a0a', light: '#ffd9d0' }, // 60 · rubi
  { color: '#67e8f9', deep: '#073e4c', light: '#e0fcff' }, // 70 · diamante
  { color: '#a5b4fc', deep: '#120f33', light: '#e4e8ff' }, // 80 · obsidiana
  { color: '#fde68a', deep: '#5b0d33', light: '#fff8dc' } // 90 · celestial
]

/** Índices de TONES em ordem de matiz: rubi, ouro, celestial, esmeralda, diamante, safira, obsidiana, ametista. */
export const HUE_ORDER = [5, 1, 8, 2, 6, 3, 7, 4] as const

/** O arco-íris da coroação (cores dos marcos em ordem de matiz). */
export const SPECTRUM: readonly string[] = HUE_ORDER.map((i) => TONES[i].color)

/** Paradas de um degradê com o arco-íris de ponta a ponta. */
export function spectrumStops(grad: CanvasGradient, from = 0, to = 1): CanvasGradient {
  SPECTRUM.forEach((c, i) => grad.addColorStop(from + ((to - from) * i) / (SPECTRUM.length - 1), c))
  return grad
}

