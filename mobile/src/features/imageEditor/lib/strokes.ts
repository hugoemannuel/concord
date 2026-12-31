// Riscar a foto à mão: cores, espessuras e o traço como caminho SVG (Skia aqui, Path2D no desktop).
import type { Point, Size } from './cropBox'

export const PEN_COLORS = [
  { value: '#ef4444', label: 'Vermelho' },
  { value: '#eab308', label: 'Amarelo' },
  { value: '#22c55e', label: 'Verde' },
  { value: '#38bdf8', label: 'Azul' },
  { value: '#ffffff', label: 'Branco' },
  { value: '#000000', label: 'Preto' }
] as const

/** Em relação ao lado maior da imagem: o risco tem a mesma cara na prévia e no arquivo. */
export const PEN_WIDTHS = [
  { value: 0.004, label: 'Fina', dot: 4 },
  { value: 0.01, label: 'Média', dot: 8 },
  { value: 0.02, label: 'Grossa', dot: 14 }
] as const

export interface Pen {
  color: string
  width: number
}

export const DEFAULT_PEN: Pen = { color: PEN_COLORS[0].value, width: PEN_WIDTHS[1].value }

/** Mais perto do que isso não muda o desenho. */
const MIN_STEP = 0.0015

export function extendStroke(points: Point[], next: Point): Point[] {
  const last = points.at(-1)
  if (last && Math.hypot(last.x - next.x, last.y - next.y) < MIN_STEP) return points
  return [...points, next]
}

/** O traço em pixels da imagem, com as curvas suaves da transmissão. Um ponto só vira uma bolinha. */
export function strokePath(points: Point[], image: Size): string {
  const at = points.map((p) => ({ x: p.x * image.width, y: p.y * image.height }))
  const [first] = at
  if (!first) return ''
  const last = at[at.length - 1]
  const curves = at
    .slice(1, -1)
    .map((p, i) => `Q${p.x} ${p.y} ${(p.x + at[i + 2].x) / 2} ${(p.y + at[i + 2].y) / 2}`)
  const end = `L${last.x + (at.length === 1 ? 0.01 : 0)} ${last.y}`
  return [`M${first.x} ${first.y}`, ...curves, end].join(' ')
}

export const strokeWidth = (width: number, image: Size): number =>
  Math.max(1, width * Math.max(image.width, image.height))
