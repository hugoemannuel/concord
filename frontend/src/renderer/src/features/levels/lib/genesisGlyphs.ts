/**
 * Algarismos de um traço só (linha central), para o cometa do marco 90
 * escrever o número como quem desenha uma constelação. Cada algarismo vive
 * numa caixa 0–1 (y para baixo); a montagem junta tudo num caminho com
 * comprimento acumulado e "saltos" (caneta levantada) entre os traços.
 */

type P = readonly [number, number]
type Stroke = P[]

/** Arco de elipse de `a0` a `a1` (rad, y para baixo). */
function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number): Stroke {
  const n = Math.max(6, Math.ceil((Math.abs(a1 - a0) / Math.PI) * 22))
  const out: Stroke = []
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n
    out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)])
  }
  return out
}

/** Linha reta, em pedaços (as estrelas caem ao longo dela). */
function line(...pts: P[]): Stroke {
  const out: Stroke = [pts[0]]
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1]
    const [bx, by] = pts[i]
    const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) * 8))
    for (let k = 1; k <= n; k++) out.push([ax + ((bx - ax) * k) / n, ay + ((by - ay) * k) / n])
  }
  return out
}

const PI = Math.PI

const DIGITS: Record<string, () => Stroke[]> = {
  '0': () => [arc(0.5, 0.5, 0.43, 0.5, -PI / 2, -PI / 2 - 2 * PI)],
  '1': () => [line([0.2, 0.24], [0.6, 0], [0.6, 1])],
  '2': () => [
    [
      ...arc(0.5, 0.3, 0.4, 0.3, PI + 0.35, 2 * PI + 0.55),
      ...line([0.8, 0.5], [0.06, 1], [0.96, 1])
    ]
  ],
  '3': () => [
    [
      ...arc(0.48, 0.26, 0.38, 0.26, PI + 0.45, 2 * PI + PI / 2),
      ...arc(0.5, 0.73, 0.43, 0.27, -PI / 2, PI - 0.4)
    ]
  ],
  '4': () => [line([0.72, 1], [0.72, 0], [0.04, 0.7], [0.98, 0.7])],
  '5': () => [
    [...line([0.88, 0], [0.2, 0], [0.16, 0.46]), ...arc(0.5, 0.68, 0.42, 0.32, -2.4, 2.6)]
  ],
  '6': () => [[...arc(0.58, 0.62, 0.48, 0.62, -1.25, -3.3), ...arc(0.5, 0.7, 0.4, 0.3, PI, -PI)]],
  '7': () => [line([0.04, 0], [0.96, 0], [0.36, 1])],
  '8': () => [
    [
      ...arc(0.5, 0.25, 0.34, 0.25, PI / 2, 2.5 * PI),
      ...arc(0.5, 0.72, 0.42, 0.28, -PI / 2, 1.5 * PI)
    ]
  ],
  '9': () => [[...arc(0.5, 0.32, 0.42, 0.32, 0, -2 * PI), ...arc(0.42, 0.32, 0.5, 0.68, 0, 1.75)]]
}

export interface GlyphPath {
  /** Pontos (x, y) em px, relativos ao centro do número. */
  pts: Float32Array
  /** Comprimento acumulado até cada ponto. */
  len: Float32Array
  /** 1: o trecho que chega neste ponto é traço; 0: salto (caneta levantada). */
  pen: Uint8Array
  total: number
}

/** Medidas do algarismo em fração da fonte (como os algarismos do título em DOM). */
export const GLYPH = { width: 0.5, height: 0.7, advance: 0.64 } as const

export function glyphPath(text: string, fontPx: number): GlyphPath {
  const chars = text.split('').filter((c) => DIGITS[c])
  const gw = GLYPH.width * fontPx
  const gh = GLYPH.height * fontPx
  const adv = GLYPH.advance * fontPx
  const left = -((chars.length - 1) * adv + gw) / 2
  const xs: number[] = []
  const pens: number[] = []
  chars.forEach((c, ci) => {
    for (const stroke of DIGITS[c]()) {
      stroke.forEach(([x, y], k) => {
        xs.push(left + ci * adv + x * gw, -gh / 2 + y * gh)
        pens.push(k === 0 ? 0 : 1)
      })
    }
  })
  const n = pens.length
  const pts = new Float32Array(xs)
  const len = new Float32Array(n)
  for (let i = 1; i < n; i++) {
    len[i] = len[i - 1] + Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1])
  }
  return { pts, len, pen: new Uint8Array(pens), total: n ? len[n - 1] : 0 }
}

/** Índice do último ponto com comprimento acumulado ≤ s (busca binária). */
export function indexAt(path: GlyphPath, s: number): number {
  let lo = 0
  let hi = path.pen.length - 1
  if (hi < 0) return -1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (path.len[mid] <= s) lo = mid
    else hi = mid - 1
  }
  return lo
}

/** Posição no caminho no comprimento `s` (escreve em `out`, sem alocar). */
export function pointAt(path: GlyphPath, s: number, out: { x: number; y: number }): void {
  const i = indexAt(path, s)
  if (i < 0) {
    out.x = 0
    out.y = 0
    return
  }
  const j = Math.min(path.pen.length - 1, i + 1)
  const seg = path.len[j] - path.len[i]
  const k = seg > 0 ? Math.min(1, Math.max(0, (s - path.len[i]) / seg)) : 0
  out.x = path.pts[i * 2] + (path.pts[j * 2] - path.pts[i * 2]) * k
  out.y = path.pts[i * 2 + 1] + (path.pts[j * 2 + 1] - path.pts[i * 2 + 1]) * k
}

/** Estrelas ao longo dos traços (não nos saltos), uma a cada `gap` px: índices de comprimento. */
export function glyphStars(path: GlyphPath, gap: number): Float32Array {
  const out: number[] = []
  let next = 0
  for (let i = 1; i < path.pen.length; i++) {
    if (!path.pen[i]) {
      out.push(path.len[i])
      next = path.len[i] + gap
      continue
    }
    while (next <= path.len[i]) {
      out.push(next)
      next += gap
    }
  }
  return new Float32Array(out)
}
