import type { SceneInput } from './milestoneScenes'

/**
 * Palco da cena do marco 90: onde nasce o universo (o centro do número), a
 * escala dos traços e o alcance até o canto mais longe, do celular (360 px)
 * ao monitor largo.
 */
export interface GenesisStage {
  w: number
  h: number
  cx: number
  /** Centro do número (o título em DOM tem a faixa embaixo: o número fica acima de cy). */
  ny: number
  fontPx: number
  /** Escala de traços e peças (1 ≈ tela de 700 px no lado menor). */
  unit: number
  /** Lado menor da tela. */
  min: number
  /** Distância do centro do número até o canto mais longe. */
  reach: number
  landscape: boolean
}

/**
 * Meia altura da faixa (com a margem) que o título em DOM põe embaixo do
 * número. O título fica num bloco com metade da largura da tela; medido no
 * navegador com "Marco 90 · Constelação": 1 linha a partir de 548 px, 2 abaixo.
 */
export function labelHalf90(w: number): number {
  const lines = w >= 548 ? 1 : 2
  return (18 + 16 * lines) / 2
}

export function genesisStage(
  s: Pick<SceneInput, 'w' | 'h' | 'cx' | 'cy' | 'fontPx'>
): GenesisStage {
  const ny = s.cy - labelHalf90(s.w)
  const min = Math.min(s.w, s.h)
  return {
    w: s.w,
    h: s.h,
    cx: s.cx,
    ny,
    fontPx: s.fontPx,
    unit: Math.min(1.5, Math.max(0.5, min / 700)),
    min,
    reach: Math.hypot(Math.max(s.cx, s.w - s.cx), Math.max(ny, s.h - ny)),
    landscape: s.w >= s.h
  }
}
