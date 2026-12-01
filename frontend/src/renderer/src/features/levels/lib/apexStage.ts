import type { SceneInput } from './milestoneScenes'

/**
 * Palco da coroação (marco 100): onde ficam a coroa, a palavra e a faixa (as
 * mesmas medidas do título em DOM, que só guarda o lugar), o anel dos selos e
 * dos portais, a órbita do trono e a escala dos traços, do celular (360 px)
 * ao monitor largo.
 */
export interface ApexStage {
  w: number
  h: number
  cx: number
  cy: number
  /** Escala de traços e peças (1 ≈ tela de 700 px no lado menor). */
  unit: number
  min: number
  /** Distância do centro até o canto mais longe. */
  reach: number
  /** Tamanho da fonte da palavra (o do título em DOM). */
  wordPx: number
  /** Centro vertical da palavra e o topo dela. */
  wordY: number
  wordTop: number
  /** Centro vertical da faixa "Nível N" (em DOM). */
  bandY: number
  /** Anel dos selos e dos portais em volta do centro. */
  ringX: number
  ringY: number
  /** Raio de cada portal no anel. */
  portalR: number
  /** Órbita do trono (elipse em volta do título). */
  orbitX: number
  orbitY: number
}

/** Medidas do título em DOM (LevelUpMilestone): coroa, palavra, margem e faixa. */
export const CROWN_K = 0.45
export const WORD_K = 0.42
export const BAND_GAP = 8
export const BAND_H = 26

export function titleBox(fontPx: number): { crownH: number; wordPx: number; height: number } {
  const crownH = (Math.round(fontPx * CROWN_K) * 72) / 96
  const wordPx = fontPx * WORD_K
  return { crownH, wordPx, height: crownH + wordPx + BAND_GAP + BAND_H }
}

export function apexStage(s: Pick<SceneInput, 'w' | 'h' | 'cx' | 'cy' | 'fontPx'>): ApexStage {
  const box = titleBox(s.fontPx)
  const top = s.cy - box.height / 2
  const wordTop = top + box.crownH
  const min = Math.min(s.w, s.h)
  const ringX = Math.min(s.w * 0.36, s.h * 0.62)
  const ringY = Math.min(s.h * 0.32, s.w * 0.55)
  return {
    w: s.w,
    h: s.h,
    cx: s.cx,
    cy: s.cy,
    unit: Math.min(1.6, Math.max(0.5, min / 700)),
    min,
    reach: Math.hypot(Math.max(s.cx, s.w - s.cx), Math.max(s.cy, s.h - s.cy)),
    wordPx: box.wordPx,
    wordY: wordTop + box.wordPx / 2,
    wordTop,
    bandY: wordTop + box.wordPx + BAND_GAP + BAND_H / 2,
    ringX,
    ringY,
    portalR: Math.min(ringX, ringY) * 0.36,
    orbitX: Math.min(s.w * 0.44, s.h * 0.95),
    orbitY: Math.min(s.h * 0.3, s.w * 0.8)
  }
}
