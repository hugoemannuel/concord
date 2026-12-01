import type { SceneInput } from './milestoneScenes'

/**
 * Palco da cena do marco 60: horizonte, vulcão e o número da forja, do
 * celular (360 px) ao monitor largo.
 */
export interface EmberStage {
  w: number
  h: number
  cx: number
  /** Centro do número (o título em DOM tem a faixa embaixo: o número fica acima de cy). */
  ny: number
  fontPx: number
  /** Linha do horizonte da planície. */
  horizon: number
  /** Escala de traços e peças (1 ≈ tela de 700 px no lado menor). */
  unit: number
  /** Distância do centro do número até o canto mais longe. */
  reach: number
  /** Boca da cratera e meia largura da base do vulcão. */
  craterY: number
  volcanoHalf: number
}

/**
 * Meia altura da faixa (com a margem) que o título em DOM põe embaixo do
 * número. O bloco do título tem metade da largura da tela, então a faixa
 * quebra no celular (medido com "Marco 60 · Fogo de rubi": 1 linha a partir
 * de 552 px, 2 a partir de 330).
 */
export function emberLabelHalf(w: number): number {
  const lines = w >= 552 ? 1 : w >= 330 ? 2 : 3
  return (18 + 16 * lines) / 2
}

export function emberStage(s: Pick<SceneInput, 'w' | 'h' | 'cx' | 'cy' | 'fontPx'>): EmberStage {
  const ny = s.cy - emberLabelHalf(s.w)
  const horizon = s.h * 0.58
  return {
    w: s.w,
    h: s.h,
    cx: s.cx,
    ny,
    fontPx: s.fontPx,
    horizon,
    unit: Math.min(1.4, Math.max(0.55, Math.min(s.w, s.h) / 700)),
    reach: Math.hypot(Math.max(s.cx, s.w - s.cx), Math.max(ny, s.h - ny)),
    craterY: horizon - Math.min(s.h * 0.26, s.w * 0.3),
    volcanoHalf: Math.min(s.w * 0.4, s.h * 0.6)
  }
}
