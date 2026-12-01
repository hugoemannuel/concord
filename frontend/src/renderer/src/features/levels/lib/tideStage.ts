import type { SceneInput } from './milestoneScenes'

/**
 * Palco da cena do marco 40: onde fica o horizonte, o número de água e a
 * órbita do cardume, do celular (360 px) ao monitor largo.
 */
export interface TideStage {
  w: number
  h: number
  cx: number
  /** Centro do número (o título em DOM tem a faixa embaixo: o número fica acima de cy). */
  ny: number
  fontPx: number
  /** Linha do horizonte no presságio. */
  horizon: number
  /** Escala de traços e peças (1 ≈ tela de 700 px no lado menor). */
  unit: number
  /** Raios da órbita do cardume em volta do número. */
  ringX: number
  ringY: number
  /** Distância do centro até o canto mais longe. */
  reach: number
}

/**
 * Meia altura da faixa (com a margem) que o título em DOM põe embaixo do
 * número. O título fica num bloco com metade da largura da tela, então em
 * telas estreitas a faixa quebra em 2 ou 3 linhas e o número sobe (medido
 * com "Marco 40 · Maré de safira": 1 linha a partir de 590 px, 2 a partir de 365).
 */
export function labelHalf(w: number): number {
  const lines = w >= 590 ? 1 : w >= 365 ? 2 : 3
  return (18 + 16 * lines) / 2
}

export function tideStage(s: Pick<SceneInput, 'w' | 'h' | 'cx' | 'cy' | 'fontPx'>): TideStage {
  const ny = s.cy - labelHalf(s.w)
  return {
    w: s.w,
    h: s.h,
    cx: s.cx,
    ny,
    fontPx: s.fontPx,
    horizon: s.h * 0.6,
    unit: Math.min(1.4, Math.max(0.55, Math.min(s.w, s.h) / 700)),
    ringX: Math.min(s.w * 0.45, s.fontPx * 1.3),
    ringY: Math.min(ny * 0.85, (s.h - ny) * 0.85, s.fontPx * 0.78),
    reach: Math.hypot(Math.max(s.cx, s.w - s.cx), Math.max(ny, s.h - ny))
  }
}
