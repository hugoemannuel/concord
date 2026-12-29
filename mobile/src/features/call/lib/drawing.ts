// Desenhar na transmissão: as contas dos traços (o formato é o do desktop, annotationStore.ts). Puro.

export type DrawTool = 'pen' | 'highlighter' | 'laser' | 'eraser'

/** De 0 a 1 dentro da imagem da transmissão: cada aparelho mostra ela de um tamanho. */
export interface DrawPoint {
  x: number
  y: number
}

export interface DrawStroke {
  id: string
  sharer_id: string
  user_id: string
  tool: DrawTool
  color: string
  width: number
  points: DrawPoint[]
  created_at: number
  fade_out?: boolean
}

export interface DrawPen {
  tool: DrawTool
  color: string
  width: number
}

export const DRAW_COLORS = [
  { value: '#ef4444', label: 'Vermelho' },
  { value: '#eab308', label: 'Amarelo' },
  { value: '#22c55e', label: 'Verde' },
  { value: '#38bdf8', label: 'Azul' },
  { value: '#a855f7', label: 'Roxo' },
  { value: '#ffffff', label: 'Branco' }
] as const
export const DRAW_WIDTHS = [2, 4, 8] as const
/** O laser some sozinho nesse tempo. */
export const LASER_MS = 2500

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

/** Onde a imagem aparece dentro do quadro (inteira, com faixas pretas nas sobras). */
export function mediaRect(box: { width: number; height: number }, aspect: number): Rect {
  const width = Math.min(box.width, box.height * aspect)
  const height = Math.min(box.height, box.width / aspect)
  return { x: (box.width - width) / 2, y: (box.height - height) / 2, width, height }
}

const unit = (n: number): number => Math.round(Math.min(1, Math.max(0, n)) * 10_000) / 10_000

/** O toque (em dp, no quadro) -> ponto da imagem. */
export function toDrawPoint(x: number, y: number, rect: Rect): DrawPoint {
  return { x: unit((x - rect.x) / rect.width), y: unit((y - rect.y) / rect.height) }
}

const distance = (a: DrawPoint, b: DrawPoint): number => Math.hypot(a.x - b.x, a.y - b.y)
/** Mais perto do que isso não muda o desenho. */
const MIN_STEP = 0.002
/** O servidor derruba a conexão com mensagem acima de 64 KB: um traço cheio fica em uns 20 KB. */
export const MAX_POINTS = 800

/** Soma o ponto ao traço, sem repetir e sem passar do que cabe numa mensagem. */
export function extendStroke(points: DrawPoint[], next: DrawPoint): DrawPoint[] {
  const last = points.at(-1)
  if (points.length >= MAX_POINTS || (last && distance(last, next) < MIN_STEP)) return points
  return [...points, next]
}

/** O traço como caminho SVG, com as curvas suaves do desktop. Um ponto só vira uma bolinha. */
export function strokePath(points: DrawPoint[], rect: Rect): string {
  const at = points.map((p) => ({ x: rect.x + p.x * rect.width, y: rect.y + p.y * rect.height }))
  const [first] = at
  if (!first) return ''
  const last = at.at(-1)!
  const curves = at.slice(1, -1).map((p, i) => `Q${p.x} ${p.y} ${(p.x + at[i + 2]!.x) / 2} ${(p.y + at[i + 2]!.y) / 2}`)
  return [`M${first.x} ${first.y}`, ...curves, `L${last.x + (at.length === 1 ? 0.01 : 0)} ${last.y}`].join(' ')
}

/** Como cada ferramenta pinta: o marca-texto é largo e transparente. */
export function strokeLook({ tool, width }: Pick<DrawStroke, 'tool' | 'width'>): { strokeWidth: number; opacity: number; cap: 'round' | 'square' } {
  if (tool === 'highlighter') return { strokeWidth: width * 3.5, opacity: 0.4, cap: 'square' }
  return { strokeWidth: tool === 'laser' ? width * 1.5 : width, opacity: 1, cap: 'round' }
}

const ERASER_RADIUS = 0.03

/** O meu traço mais recente embaixo da borracha (o dos outros, só eles ou o "Limpar"). */
export function strokeUnder(strokes: DrawStroke[], point: DrawPoint, meId: string): DrawStroke | undefined {
  return strokes.findLast((s) => s.user_id === meId && s.points.some((p) => distance(p, point) < ERASER_RADIUS))
}
