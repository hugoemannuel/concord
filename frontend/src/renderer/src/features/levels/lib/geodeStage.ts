import type { SceneInput } from './milestoneScenes'

/**
 * Palco da cena do marco 50: onde fica o número de cristal, o monólito e o
 * chão do geodo, do celular (360 px) ao monitor largo.
 */
export interface GeodeStage {
  w: number
  h: number
  cx: number
  /** Centro do número (o título em DOM tem a faixa embaixo: o número fica acima de cy). */
  ny: number
  fontPx: number
  /** Escala de traços e peças (1 ≈ tela de 700 px no lado menor). */
  unit: number
  /** Linha do chão do geodo (onde os cristais da erupção nascem). */
  floor: number
  /** Distância do centro até o canto mais longe. */
  reach: number
  /** Retângulo do monólito (o número fica dentro dele). */
  mono: { x: number; y: number; w: number; h: number }
}

/**
 * Meia altura da faixa (com a margem) que o título em DOM põe embaixo do
 * número. O título fica num bloco com metade da largura da tela, então em
 * telas estreitas a faixa quebra e o número sobe (medido no navegador com
 * "Marco 50 · Cristais de ametista": 1 linha a partir de 705 px, 2 a partir
 * de 455, 3 abaixo disso).
 */
export function geodeLabelHalf(w: number): number {
  const lines = w >= 705 ? 1 : w >= 455 ? 2 : 3
  return (18 + 16 * lines) / 2
}

export function geodeStage(s: Pick<SceneInput, 'w' | 'h' | 'cx' | 'cy' | 'fontPx'>): GeodeStage {
  const ny = s.cy - geodeLabelHalf(s.w)
  const monoW = Math.min(s.w * 0.8, s.fontPx * 1.95)
  // A ponta do monólito pode passar do topo da tela (ele é enorme).
  const top = ny - s.fontPx * 1.1 - monoW * 0.55
  return {
    w: s.w,
    h: s.h,
    cx: s.cx,
    ny,
    fontPx: s.fontPx,
    unit: Math.min(1.4, Math.max(0.55, Math.min(s.w, s.h) / 700)),
    floor: s.h * 0.74,
    reach: Math.hypot(Math.max(s.cx, s.w - s.cx), Math.max(ny, s.h - ny)),
    mono: { x: s.cx - monoW / 2, y: top, w: monoW, h: s.h * 1.02 - top }
  }
}
