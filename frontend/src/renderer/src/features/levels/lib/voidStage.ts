import type { SceneInput } from './milestoneScenes'
import { labelHalf } from './tideStage'

/**
 * Palco da cena do marco 80: onde nasce o buraco (no centro do número), o
 * tamanho da sombra, do planeta e da lua e a escala da malha do espaço-tempo,
 * do celular (360 px) ao monitor largo.
 */
export interface VoidStage {
  w: number
  h: number
  cx: number
  /** Centro do número e do buraco (acima de cy: a faixa do título fica embaixo). */
  ny: number
  fontPx: number
  /** Escala de traços (1 ≈ tela de 700 px no lado menor). */
  unit: number
  /** Raio da sombra do buraco já formado. */
  rs: number
  /** Distância do centro até o canto mais longe. */
  reach: number
  /** Planeta (centro e raio) e lua. */
  px: number
  py: number
  pr: number
  mx: number
  my: number
  mr: number
  /** Pixels por unidade da malha na profundidade do buraco. */
  grid: number
}

export function voidStage(s: Pick<SceneInput, 'w' | 'h' | 'cx' | 'cy' | 'fontPx'>): VoidStage {
  const ny = s.cy - labelHalf(s.w)
  const m = Math.min(s.w, s.h)
  const portrait = s.w < s.h
  const pr = m * (portrait ? 0.2 : 0.17)
  const px = portrait ? s.w * 0.2 : s.w * 0.15
  const py = portrait ? s.h * 0.84 : s.h * 0.8
  return {
    w: s.w,
    h: s.h,
    cx: s.cx,
    ny,
    fontPx: s.fontPx,
    unit: Math.min(1.4, Math.max(0.55, m / 700)),
    rs: m * 0.11,
    reach: Math.hypot(Math.max(s.cx, s.w - s.cx), Math.max(ny, s.h - ny)),
    px,
    py,
    pr,
    mx: px + pr * (portrait ? 1.35 : 1.75),
    my: py - pr * (portrait ? 1.25 : 1.05),
    mr: pr * 0.27,
    grid: m * 0.075
  }
}
