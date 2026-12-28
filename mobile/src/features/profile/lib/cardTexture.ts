// As texturas do fundo do cartão (assets/profileTheme.css do desktop) como um caminho só, com a cor do texto:
// pontos, listras e grade. O granulado é ruído e quem desenha é o CardTexture.

export interface TexturePath {
  path: string
  strokeWidth: number
  opacity: number
  /** Ponta redonda: um traço sem comprimento vira um ponto. */
  round: boolean
}

const DOT_STEP = 12
/** 9 px de uma listra à outra, medidos na diagonal. */
const LINE_STEP = 9 * Math.SQRT2
const GRID_STEP = 16

const steps = (from: number, to: number, step: number): number[] => Array.from({ length: Math.max(0, Math.ceil((to - from) / step)) }, (_, i) => from + i * step)
const px = (n: number): number => Math.round(n * 100) / 100

function dots(w: number, h: number): string {
  const half = DOT_STEP / 2
  return steps(half, h, DOT_STEP)
    .flatMap((y) => steps(half, w, DOT_STEP).map((x) => `M${x} ${y}h0.01`))
    .join('')
}

const lines = (w: number, h: number): string =>
  steps(0, w + h, LINE_STEP)
    .map((x) => `M${px(x)} 0L${px(x - h)} ${h}`)
    .join('')

const grid = (w: number, h: number): string =>
  steps(0.5, w, GRID_STEP)
    .map((x) => `M${x} 0V${h}`)
    .concat(steps(0.5, h, GRID_STEP).map((y) => `M0 ${y}H${w}`))
    .join('')

/** O desenho da textura num cartão de w×h; null = sem textura (ou granulado). */
export function texturePath(texture: string, w: number, h: number): TexturePath | null {
  if (texture === 'dots') return { path: dots(w, h), strokeWidth: 2.6, opacity: 0.18, round: true }
  if (texture === 'lines') return { path: lines(w, h), strokeWidth: 2, opacity: 0.08, round: false }
  if (texture === 'grid') return { path: grid(w, h), strokeWidth: 1, opacity: 0.1, round: false }
  return null
}
