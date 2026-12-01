import { bakeRows, schedule, type ApexBakery } from './apexBake'
import { fbm, makeNoise, makeTex, type Tex } from './genesisNoise'
import { drawGlow, hexA, rng } from './sceneKit'

/**
 * Pincéis das peças pintadas uma vez na coroação (marco 100): a peça é um
 * canvas escondido com o próprio sistema de coordenadas (centro em 0,0), o
 * ladrilho de nuvem que dá textura e traços que se repetem em vários mundos
 * (feixes de luz irregulares, brilhos espalhados, faixas de degradê).
 */

export interface Piece {
  tex: Tex | null
  /** Retângulo da peça em coordenadas de desenho (centro em 0,0). */
  w: number
  h: number
  /** Pixels da peça por unidade de desenho. */
  res: number
}

/** Uma peça w×h (unidades de desenho), com no máximo `maxPx` de lado. */
export function makePiece(w: number, h: number, maxPx: number): Piece {
  const side = Math.max(w, h, 1e-3)
  // Peças em unidades pequenas (raio 1) sobem de resolução; as grandes nunca passam de 1×.
  const res = side <= 8 ? maxPx / side : Math.min(1, maxPx / side)
  return { tex: makeTex(w * res, h * res), w, h, res }
}

/** Agenda a pintura da peça (no contexto dela, já centrado em 0,0). */
export function paintLater(
  bakery: ApexBakery,
  by: number,
  p: Piece,
  paint: (g: CanvasRenderingContext2D) => void
): void {
  const tex = p.tex
  if (!tex) return
  schedule(bakery, by, () => {
    tex.g.setTransform(p.res, 0, 0, p.res, tex.w / 2, tex.h / 2)
    paint(tex.g)
    tex.g.setTransform(1, 0, 0, 1, 0, 0)
    tex.g.globalAlpha = 1
    tex.g.globalCompositeOperation = 'source-over'
  })
}

/** Desenha a peça centrada no transform atual, na escala `k`. */
export function drawPiece(ctx: CanvasRenderingContext2D, p: Piece, k = 1): void {
  if (!p.tex) return
  ctx.drawImage(p.tex.canvas, (-p.w / 2) * k, (-p.h / 2) * k, p.w * k, p.h * k)
}

const GLOW_PX = 160

/** Brilho redondo macio (160 px, queda suave): para brilhos grandes sem degraus. */
export function makeGlow(color: string): Piece {
  const p = makePiece(2, 2, GLOW_PX)
  const g = p.tex?.g
  if (!g || !p.tex) return p
  const m = GLOW_PX / 2
  const grad = g.createRadialGradient(m, m, 0, m, m, m)
  const stops: [number, number][] = [[0, 1], [0.08, 0.86], [0.2, 0.55], [0.36, 0.28], [0.55, 0.11], [0.75, 0.035], [1, 0]]
  for (const [at, a] of stops) grad.addColorStop(at, hexA(color, a))
  g.fillStyle = grad
  g.fillRect(0, 0, GLOW_PX, GLOW_PX)
  return p
}

/** Carimba o brilho macio de raio `rad` em (x, y). */
export function glowAt(ctx: CanvasRenderingContext2D, p: Piece, x: number, y: number, rad: number, alpha: number): void {
  if (!p.tex || alpha <= 0.002 || rad <= 0.5) return
  ctx.globalAlpha = Math.min(1, alpha)
  ctx.drawImage(p.tex.canvas, x - rad, y - rad, rad * 2, rad * 2)
  ctx.globalAlpha = 1
}

/** Ladrilho de nuvem (fBm em tons de cinza, com alfa) para texturizar os mundos. */
export const TILE = 192

export function makeCloudTile(r: () => number, bakery: ApexBakery): Tex | null {
  const tex = makeTex(TILE, TILE)
  if (!tex) return null
  const n = makeNoise(rng(Math.floor(r() * 1e9)))
  const f = (a: number, b: number): number => fbm(n, a * 4, b * 4, 5)
  bakeRows(bakery, 250, tex, 24, (y, d) => {
    for (let x = 0; x < TILE; x++) {
      // Ruído periódico: mistura das quatro cópias para o ladrilho emendar.
      const u = x / TILE
      const v = y / TILE
      const val =
        f(u, v) * (1 - u) * (1 - v) +
        f(u - 1, v) * u * (1 - v) +
        f(u, v - 1) * (1 - u) * v +
        f(u - 1, v - 1) * u * v
      const i = (y * TILE + x) * 4
      d[i] = d[i + 1] = d[i + 2] = Math.max(0, Math.min(255, val * 255))
      d[i + 3] = 255
    }
  })
  return tex
}

/** Cobre o retângulo com o ladrilho (textura de nuvem) no modo `mode`. */
export function cloud(
  g: CanvasRenderingContext2D,
  tile: Tex | null,
  w: number,
  h: number,
  alpha: number,
  scale: number,
  mode: GlobalCompositeOperation
): void {
  if (!tile) return
  const pat = g.createPattern(tile.canvas, 'repeat')
  if (!pat) return
  g.save()
  g.globalCompositeOperation = mode
  g.globalAlpha = alpha
  g.scale(scale, scale)
  g.fillStyle = pat
  g.fillRect(-w / 2 / scale, -h / 2 / scale, w / scale, h / scale)
  g.restore()
}

/** Faixa de degradê linear com paradas [posição, cor]. */
export function band(
  g: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  stops: [number, string][],
  rect: [number, number, number, number]
): void {
  const grad = g.createLinearGradient(x0, y0, x1, y1)
  for (const [at, c] of stops) grad.addColorStop(at, c)
  g.fillStyle = grad
  g.fillRect(rect[0], rect[1], rect[2], rect[3])
}

/** Brilho radial [posição, cor] centrado em (x, y). */
export function bloom(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  rad: number,
  stops: [number, string][]
): void {
  const grad = g.createRadialGradient(x, y, 0, x, y, rad)
  for (const [at, c] of stops) grad.addColorStop(at, c)
  g.fillStyle = grad
  g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
}

/**
 * Feixes de luz saindo de (x, y) num leque irregular: larguras, comprimentos
 * e forças diferentes (nunca raios de roda iguais).
 */
export function shafts(
  g: CanvasRenderingContext2D,
  seed: number,
  x: number,
  y: number,
  len: number,
  dir: number,
  spread: number,
  n: number,
  color: string,
  alpha: number
): void {
  const r = rng(seed)
  g.save()
  g.globalCompositeOperation = 'lighter'
  g.fillStyle = color
  for (let i = 0; i < n; i++) {
    const a = dir + (r() - 0.5) * spread
    const wide = 0.008 + r() ** 2 * 0.05
    const l = len * (0.45 + r() * 0.55)
    g.globalAlpha = alpha * (0.15 + r() * 0.85)
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + Math.cos(a - wide) * l, y + Math.sin(a - wide) * l)
    g.lineTo(x + Math.cos(a + wide) * l, y + Math.sin(a + wide) * l)
    g.closePath()
    g.fill()
  }
  g.restore()
}

/** Brilhos espalhados no retângulo (estrelas, poeira, vagalumes). */
export function dust(
  g: CanvasRenderingContext2D,
  seed: number,
  w: number,
  h: number,
  n: number,
  colors: readonly string[],
  size: number,
  alpha: number
): void {
  const r = rng(seed)
  g.save()
  g.globalCompositeOperation = 'lighter'
  for (let i = 0; i < n; i++) {
    const k = r() ** 3
    drawGlow(
      g,
      colors[i % colors.length],
      (r() - 0.5) * w,
      (r() - 0.5) * h,
      size * (0.4 + k * 2.6),
      alpha * (0.3 + 0.7 * r())
    )
  }
  g.restore()
}
