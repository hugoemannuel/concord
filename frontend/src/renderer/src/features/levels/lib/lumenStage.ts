import type { SceneInput } from './milestoneScenes'

/**
 * Palco da cena do marco 70: onde fica o número (e o fim do túnel, que é o
 * mesmo ponto), o tamanho do diamante e da pedra, do celular (360 px) ao
 * monitor largo.
 */
export interface LumenStage {
  w: number
  h: number
  cx: number
  /** Centro do número e ponto de fuga do túnel. */
  ny: number
  fontPx: number
  /** Escala de traços e peças (1 ≈ tela de 700 px no lado menor). */
  unit: number
  /** Meia altura do diamante bruto do começo. */
  gem: number
  /** Meia largura e meia altura da pedra que vira o número. */
  stoneX: number
  stoneY: number
  /** Distância do centro até o canto mais longe. */
  reach: number
}

/**
 * Meia altura da faixa (com a margem) que o título em DOM põe embaixo do
 * número. O bloco do título tem no máximo metade da largura da tela, então a
 * faixa quebra em 2 ou 3 linhas no celular e o número sobe. Medido no
 * navegador com "Marco 70 · Prisma de diamante": 1 linha a partir de 680 px,
 * 2 a partir de 420 (26, 42 e 58 px de altura).
 */
export function lumenLabelHalf(w: number): number {
  const lines = w >= 680 ? 1 : w >= 420 ? 2 : 3
  return (18 + 16 * lines) / 2
}

export function lumenStage(s: Pick<SceneInput, 'w' | 'h' | 'cx' | 'cy' | 'fontPx'>): LumenStage {
  const ny = s.cy - lumenLabelHalf(s.w)
  return {
    w: s.w,
    h: s.h,
    cx: s.cx,
    ny,
    fontPx: s.fontPx,
    unit: Math.min(1.4, Math.max(0.55, Math.min(s.w, s.h) / 700)),
    gem: Math.min(s.h * 0.3, s.w * 0.36),
    stoneX: Math.min(s.w * 0.46, s.fontPx * 1.05),
    stoneY: Math.min(ny * 0.8, s.fontPx * 0.72),
    reach: Math.hypot(Math.max(s.cx, s.w - s.cx), Math.max(ny, s.h - ny))
  }
}
