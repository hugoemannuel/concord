import { hexA, prog } from './sceneKit'
import { makeSprite, type Sprite } from './sceneSprite'
import type { LumenStage } from './lumenStage'
import { kaleidoAt, LUMEN_IMPACT_MS, travelAt } from './lumenTimeline'

/**
 * A dimensão de caleidoscópio do marco 70: uma fatia de 22,5° com cacos de
 * vidro colorido e fios de luz é repintada a cada quadro num canvas de
 * trabalho (alocado uma vez, com o recorte fixo) e carimbada 16 vezes,
 * alternando espelhada: simetria de 8 lados que gira e pulsa a cada arco.
 */

const SLICE = Math.PI / 8
/** Daqui em diante a fatia para de ser repintada (fica a do fim do túnel). */
const FREEZE_AT = 3150
const SECTORS = 16
/** Resolução do canvas de trabalho (a fatia é carimbada ampliada). */
const RES = 0.6
const SHARDS = 24
const GLASS = [
  ['#cffafe', '#0891b2'],
  ['#ffffff', '#22d3ee'],
  ['#99f6e4', '#0d9488'],
  ['#ddd6fe', '#6d28d9'],
  ['#fbcfe8', '#be185d'],
  ['#fef3c7', '#d97706'],
  ['#dbeafe', '#1d4ed8']
]

interface Work {
  canvas: HTMLCanvasElement
  g: CanvasRenderingContext2D
  bg: CanvasGradient
}

export interface Kaleido {
  /** Depois do túnel a rosácea só gira: a fatia fica parada (pintada uma vez no instante FREEZE_AT). */
  frozen: boolean
  R: number
  pad: number
  H: number
  work: Work | null
  glass: Sprite[]
  kind: Uint8Array
  ang: Float32Array
  r0: Float32Array
  speed: Float32Array
  rot: Float32Array
  spinV: Float32Array
  size: Float32Array
}

/** Um caco de vidro: losango ou triângulo comprido, cor viva, borda branca e uma lasca de reflexo. */
function paintShard(
  g: CanvasRenderingContext2D,
  inner: string,
  outer: string,
  r: () => number
): void {
  const len = 34 + r() * 16
  const wid = 10 + r() * 12
  const kite = r() < 0.6
  const pts = kite
    ? [-len, 0, (r() - 0.3) * len * 0.5, -wid, len, (r() - 0.5) * 6, (r() - 0.6) * len * 0.5, wid]
    : [-len, -wid * 0.6, len, (r() - 0.5) * wid, -len * 0.3, wid]
  const grad = g.createLinearGradient(-len, -wid, len, wid)
  grad.addColorStop(0, hexA(inner, 1))
  grad.addColorStop(0.55, hexA(outer, 0.95))
  grad.addColorStop(1, hexA(outer, 0.75))
  g.beginPath()
  g.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
  g.closePath()
  g.fillStyle = grad
  g.fill()
  g.lineJoin = 'round'
  g.lineWidth = 1.8
  g.strokeStyle = 'rgba(255,255,255,.95)'
  g.stroke()
  g.beginPath()
  g.moveTo(pts[0] * 0.8, pts[1] * 0.8)
  g.lineTo(pts[2] * 0.8, pts[3] * 0.8)
  g.lineTo(pts[2] * 0.2, pts[3] * 0.2)
  g.closePath()
  g.fillStyle = 'rgba(255,255,255,.45)'
  g.fill()
}

function makeWork(R: number, pad: number, H: number): Work | null {
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(R * RES)
  canvas.height = Math.ceil(H * RES)
  const g = canvas.getContext('2d')
  if (!g) return null
  g.setTransform(RES, 0, 0, RES, 0, pad * RES)
  // O recorte da fatia fica para sempre (um pouco além das bordas: sem fresta entre setores).
  const e = 0.012
  g.beginPath()
  g.moveTo(-2, 0)
  g.lineTo(R * 1.1 * Math.cos(-e), R * 1.1 * Math.sin(-e))
  g.lineTo(R * 1.1 * Math.cos(SLICE + e), R * 1.1 * Math.sin(SLICE + e))
  g.closePath()
  g.clip()
  const bg = g.createRadialGradient(0, 0, 0, 0, 0, R)
  bg.addColorStop(0, '#f0fdff')
  bg.addColorStop(0.07, '#5ee6f7')
  bg.addColorStop(0.3, '#0c4a6e')
  bg.addColorStop(0.65, '#1e1048')
  bg.addColorStop(1, '#04060f')
  return { canvas, g, bg }
}

export function makeKaleido(st: LumenStage, r: () => number): Kaleido {
  const R = st.reach * 1.06
  const pad = 4
  const H = R * Math.sin(SLICE + 0.02) + pad * 2
  const make = (f: () => number): Float32Array => Float32Array.from({ length: SHARDS }, f)
  return {
    frozen: false,
    R,
    pad,
    H,
    work: makeWork(R, pad, H),
    glass: GLASS.map(([a, b]) => makeSprite(-52, -52, 104, 104, 1, (g) => paintShard(g, a, b, r))),
    // Dois terços de vidro claro (ciano/branco), um terço de acento colorido.
    kind: Uint8Array.from({ length: SHARDS }, (_, i) =>
      i % 3 < 2 ? (i % 3) + (i % 2) : 3 + (i % 4)
    ),
    // Muitos cacos em cima das bordas da fatia: espelhados, viram uma forma só.
    ang: make(() => (r() < 0.5 ? r() * 0.08 : SLICE - r() * 0.08) + (r() - 0.5) * 0.06),
    r0: make(() => r()),
    speed: make(() => 0.00022 + r() * 0.00018),
    rot: make(() => r() * Math.PI * 2),
    spinV: make(() => (r() - 0.5) * 0.004),
    size: make(() => (0.6 + r() * 0.7) * (R / 700))
  }
}

/** Rosácea: três círculos no meio da fatia (espelhados, viram pétalas que se cruzam). */
const TRACERY = [
  [0.2, 0.75],
  [0.42, 0.95],
  [0.72, 1.1]
] as const

function paintTracery(g: CanvasRenderingContext2D, k: Kaleido, lt: number): void {
  const mid = SLICE / 2
  const breathe = 1 + 0.08 * Math.sin(lt * 0.006)
  g.strokeStyle = '#a5f3fc'
  g.lineWidth = 2.2
  g.globalAlpha = 0.5
  g.beginPath()
  for (const [d, size] of TRACERY) {
    const cx = Math.cos(mid) * d * k.R
    const cy = Math.sin(mid) * d * k.R
    const rad = d * k.R * Math.sin(mid) * 2 * size * breathe
    g.moveTo(cx + rad, cy)
    g.arc(cx, cy, rad, 0, Math.PI * 2)
  }
  g.stroke()
  // Fios de arco-íris em corda (sem passar pelo centro): espelhados, viram estrelas.
  g.lineWidth = 3
  for (let i = 0; i < 3; i++) {
    const r1 = k.R * (0.14 + 0.27 * i + 0.03 * Math.sin(lt * 0.004 + i))
    const r2 = k.R * (0.3 + 0.27 * i)
    g.strokeStyle = CHORDS[i]
    g.globalAlpha = 0.7
    g.beginPath()
    g.moveTo(r1, 0)
    g.lineTo(Math.cos(SLICE) * r2, Math.sin(SLICE) * r2)
    g.stroke()
  }
}

const CHORDS = ['#ffe066', '#ff4d6d', '#b86bff']

/** Repinta a fatia: fundo, rosácea, cacos indo para fora (em perspectiva). */
function paintSlice(k: Kaleido, w: Work, t: number, speedUp: number): void {
  const { g } = w
  g.globalCompositeOperation = 'source-over'
  g.globalAlpha = 1
  g.fillStyle = w.bg
  g.fillRect(-2, -k.pad, k.R + 4, k.H)
  const lt = t - LUMEN_IMPACT_MS + speedUp
  g.globalCompositeOperation = 'lighter'
  paintTracery(g, k, lt)
  g.globalCompositeOperation = 'source-over'
  for (let i = 0; i < k.ang.length; i++) {
    const u = (k.r0[i] + lt * k.speed[i]) % 1
    const d = k.R * u ** 1.4
    const s = k.size[i] * (0.35 + 1.15 * u)
    const sp = k.glass[k.kind[i]]
    if (!sp.canvas) continue
    g.save()
    g.translate(Math.cos(k.ang[i]) * d, Math.sin(k.ang[i]) * d)
    g.rotate(k.rot[i] + lt * k.spinV[i])
    g.scale(s, s)
    g.globalAlpha = Math.min(1, u * 10) * (1 - prog(u, 0.85, 1)) * 0.92
    g.drawImage(sp.canvas, sp.x, sp.y, sp.w, sp.h)
    g.restore()
  }
  g.globalAlpha = 1
}

/** As 16 fatias em volta do ponto de fuga, girando e pulsando a cada arco que passa. */
export function drawKaleido(
  ctx: CanvasRenderingContext2D,
  st: LumenStage,
  k: Kaleido,
  t: number
): void {
  const a = kaleidoAt(t)
  if (a <= 0 || !k.work) return
  const travel = travelAt(t)
  if (t < FREEZE_AT) {
    paintSlice(k, k.work, t, travel * 260)
    k.frozen = false
  } else if (!k.frozen) {
    paintSlice(k, k.work, FREEZE_AT, travelAt(FREEZE_AT) * 260)
    k.frozen = true
  }
  const frac = travel % 1
  const zoom = 1 + 0.07 * (1 - frac) ** 5 * Math.min(1, travel)
  const spin = (t - LUMEN_IMPACT_MS) * 0.00028 + travel * 0.09
  ctx.globalAlpha = a
  for (let i = 0; i < SECTORS; i++) {
    ctx.save()
    ctx.translate(st.cx, st.ny)
    ctx.rotate(spin + (i % 2 ? i + 1 : i) * SLICE)
    if (i % 2) ctx.scale(zoom, -zoom)
    else ctx.scale(zoom, zoom)
    ctx.drawImage(k.work.canvas, 0, -k.pad, k.R, k.H)
    ctx.restore()
  }
  ctx.globalAlpha = 1
}
