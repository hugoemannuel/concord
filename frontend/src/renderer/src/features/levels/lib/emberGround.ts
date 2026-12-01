import { easeOut, prog } from './sceneKit'
import { makeSprite, stamp, type Sprite } from './sceneSprite'
import { drawSoft } from './emberGlow'
import type { EmberStage } from './emberStage'
import { lavaAt, SHOCK_FROM, SHOCK_TO } from './emberTimeline'

/**
 * A planície vulcânica: chão de basalto em perspectiva e os rios de lava
 * correndo do pé do vulcão até a câmera. Os rios são pré-desenhados inteiros
 * (halo no chão, corpo laranja, placas de crosta escura e o fio branco) e,
 * por quadro, só aparecem até a frente da lava (recorte ondulado); as
 * rachaduras pretas abrem logo na frente. A onda de choque varre a planície.
 */

const RIVERS = 7
const PTS = 18
const EDGE_STEPS = 16
const DASH = [34, 22]
const NO_DASH: number[] = []

export interface EmberGround {
  floor: Sprite
  rivers: Sprite
  /** Rede de rachaduras finas acesas na planície (abre antes da lava). */
  cracks: Sprite
  /** Centro de cada rio (x, y) e a largura em cada ponto. */
  mid: Float32Array[]
  widths: Float32Array[]
  /** Profundidade (0 longe, 1 na câmera) de cada ponto. */
  depth: Float32Array
}

/** Profundidade (0 no horizonte, 1 na base da tela) → y na tela. */
export const depthY = (st: EmberStage, v: number): number =>
  st.horizon + (st.h - st.horizon) * v ** 1.6

function paintFloor(g: CanvasRenderingContext2D, st: EmberStage, r: () => number): void {
  const grad = g.createLinearGradient(0, st.horizon, 0, st.h)
  grad.addColorStop(0, '#3a120b')
  grad.addColorStop(0.12, '#1a0807')
  grad.addColorStop(1, '#070203')
  g.fillStyle = grad
  g.fillRect(0, st.horizon, st.w, st.h - st.horizon)
  // Placas de basalto, menores perto do horizonte, com a aresta de cima acesa.
  for (let i = 0; i < 220; i++) {
    const v = r()
    const y = depthY(st, v)
    const x = r() * st.w
    const s = (2 + 40 * v ** 1.4) * st.unit
    g.beginPath()
    g.moveTo(x - s, y)
    g.lineTo(x - s * 0.5, y - s * 0.3)
    g.lineTo(x + s * 0.4, y - s * 0.34)
    g.lineTo(x + s, y - s * 0.02)
    g.lineTo(x + s * 0.3, y + s * 0.22)
    g.lineTo(x - s * 0.6, y + s * 0.18)
    g.closePath()
    g.fillStyle = i % 4 === 0 ? '#1e0d0a' : i % 4 === 1 ? '#0e0505' : '#050203'
    g.fill()
    if (i % 3 === 0) {
      g.beginPath()
      g.moveTo(x - s * 0.5, y - s * 0.3)
      g.lineTo(x + s * 0.4, y - s * 0.34)
      g.strokeStyle = '#5a1e12'
      g.lineWidth = 1
      g.stroke()
    }
  }
}

/** Centro de um rio: sai do pé do vulcão e abre em leque até a câmera, serpenteando. */
function riverMid(st: EmberStage, r: () => number, i: number, depth: Float32Array): Float32Array {
  const mid = new Float32Array(PTS * 2)
  const u0 = (i / (RIVERS - 1) - 0.5) * 0.45
  const u1 = (i / (RIVERS - 1) - 0.5) * 2.8 + (r() - 0.5) * 0.35
  const phase = r() * 6
  const wig = 0.05 + r() * 0.06
  for (let k = 0; k < PTS; k++) {
    const v = depth[k]
    const u = u0 + (u1 - u0) * v ** 1.3 + wig * Math.sin(v * 10 + phase)
    mid[k * 2] = st.cx + u * st.w * 0.5 * (0.16 + 0.84 * v)
    mid[k * 2 + 1] = depthY(st, v)
  }
  return mid
}

/** Caminho da fita de um rio com a largura multiplicada por `scale`. */
function ribbonPath(g: CanvasRenderingContext2D, mid: Float32Array, wd: Float32Array, scale: number): void {
  g.beginPath()
  for (let pass = 0; pass < 2; pass++) {
    const side = pass === 0 ? -1 : 1
    for (let n = 0; n < PTS; n++) {
      const k = pass === 0 ? n : PTS - 1 - n
      const a = Math.max(0, k - 1)
      const b = Math.min(PTS - 1, k + 1)
      const dx = mid[b * 2] - mid[a * 2]
      const dy = mid[b * 2 + 1] - mid[a * 2 + 1]
      const len = Math.hypot(dx, dy) || 1
      const half = (wd[k] * scale * side) / 2
      g.lineTo(mid[k * 2] - (dy / len) * half, mid[k * 2 + 1] + (dx / len) * half)
    }
  }
  g.closePath()
}

/** Um rio inteiro: halo no chão, corpo, crosta em placas e o fio quente do meio. */
function paintRiver(g: CanvasRenderingContext2D, mid: Float32Array, wd: Float32Array, r: () => number, res: number): void {
  g.globalCompositeOperation = 'lighter'
  g.shadowColor = '#b91c1c'
  g.shadowBlur = 40 * res
  ribbonPath(g, mid, wd, 1.6)
  g.fillStyle = 'rgba(127,29,29,.45)'
  g.fill()
  g.shadowColor = '#f97316'
  g.shadowBlur = 12 * res
  ribbonPath(g, mid, wd, 1)
  g.fillStyle = '#ea580c'
  g.fill()
  g.shadowBlur = 0
  g.globalCompositeOperation = 'source-over'
  g.save()
  ribbonPath(g, mid, wd, 1)
  g.clip()
  for (let i = 0; i < PTS * 5; i++) {
    const k = Math.min(PTS - 2, Math.floor(r() * (PTS - 1)))
    const f = r()
    const x = mid[k * 2] + (mid[k * 2 + 2] - mid[k * 2]) * f + (r() - 0.5) * wd[k] * 0.8
    const y = mid[k * 2 + 1] + (mid[k * 2 + 3] - mid[k * 2 + 1]) * f
    const s = wd[k] * (0.15 + r() * 0.25)
    g.beginPath()
    g.moveTo(x - s, y)
    g.lineTo(x - s * 0.2, y - s * 0.45)
    g.lineTo(x + s, y - s * 0.1)
    g.lineTo(x + s * 0.3, y + s * 0.4)
    g.closePath()
    g.fillStyle = i % 3 === 0 ? 'rgba(69,10,10,.85)' : 'rgba(124,45,18,.7)'
    g.fill()
  }
  g.restore()
  g.globalCompositeOperation = 'lighter'
  g.beginPath()
  g.moveTo(mid[0], mid[1])
  for (let k = 1; k < PTS; k++) g.lineTo(mid[k * 2], mid[k * 2 + 1])
  g.strokeStyle = 'rgba(254,243,199,.85)'
  g.lineWidth = Math.max(1, wd[PTS - 1] * 0.12)
  g.lineJoin = 'round'
  g.stroke()
  g.globalCompositeOperation = 'source-over'
}

/** Rachaduras ramificadas pela planície, menores perto do horizonte, com brilho. */
function paintCracks(g: CanvasRenderingContext2D, st: EmberStage, r: () => number, res: number): void {
  g.lineCap = 'round'
  g.lineJoin = 'round'
  g.shadowColor = '#ea580c'
  g.shadowBlur = 8 * res
  for (let i = 0; i < 26; i++) {
    let v = 0.08 + r() * 0.92
    let x = r() * st.w
    let ang = (r() - 0.5) * Math.PI
    g.beginPath()
    g.moveTo(x, depthY(st, v))
    for (let k = 0; k < 7; k++) {
      ang += (r() - 0.5) * 0.8
      const step = (12 + 40 * v) * st.unit
      x += Math.cos(ang) * step
      v = Math.min(1.05, Math.max(0.02, v + Math.sin(ang) * step * 0.4 / (st.h - st.horizon)))
      g.lineTo(x, depthY(st, v))
    }
    g.strokeStyle = i % 3 === 0 ? '#fdba74' : '#ea580c'
    g.lineWidth = (0.6 + 2.2 * v) * st.unit
    g.stroke()
  }
  g.shadowBlur = 0
}

export function makeEmberGround(st: EmberStage, r: () => number): EmberGround {
  const depth = new Float32Array(PTS)
  for (let k = 0; k < PTS; k++) depth[k] = (k / (PTS - 1)) * 1.08
  const mid: Float32Array[] = []
  const widths: Float32Array[] = []
  for (let i = 0; i < RIVERS; i++) {
    const m = riverMid(st, r, i, depth)
    const wd = new Float32Array(PTS)
    const fat = 0.6 + r() * 0.8
    for (let k = 0; k < PTS; k++) wd[k] = (1.5 + 34 * depth[k] ** 1.5) * st.unit * fat
    mid.push(m)
    widths.push(wd)
  }
  const span = st.h - st.horizon
  const res = 0.75
  return {
    floor: makeSprite(0, st.horizon, st.w, span, 0.5, (g) => paintFloor(g, st, r)),
    rivers: makeSprite(0, st.horizon - 4, st.w, span + 4, res, (g) => {
      for (let i = 0; i < RIVERS; i++) paintRiver(g, mid[i], widths[i], r, res)
    }),
    cracks: makeSprite(0, st.horizon, st.w, span, 0.5, (g) => paintCracks(g, st, r, 0.5)),
    mid,
    widths,
    depth
  }
}

/** Índice (com fração) do ponto até onde a lava chegou. */
function frontIndex(depth: Float32Array, front: number): number {
  for (let k = 1; k < PTS; k++) {
    if (depth[k] >= front) return k - 1 + (front - depth[k - 1]) / (depth[k] - depth[k - 1])
  }
  return PTS - 1
}

function strokeMid(ctx: CanvasRenderingContext2D, mid: Float32Array, from: number, to: number): void {
  const a = Math.max(0, Math.floor(from))
  const b = Math.min(PTS - 1, Math.ceil(to))
  if (b <= a) return
  ctx.beginPath()
  ctx.moveTo(mid[a * 2], mid[a * 2 + 1])
  for (let k = a + 1; k <= b; k++) ctx.lineTo(mid[k * 2], mid[k * 2 + 1])
  ctx.stroke()
}

/** Os rios até a frente da lava: recorte com a borda de baixo ondulando. */
function revealRivers(ctx: CanvasRenderingContext2D, st: EmberStage, gr: EmberGround, y: number, t: number, k: number): void {
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(-20, st.horizon - 6)
  ctx.lineTo(st.w + 20, st.horizon - 6)
  for (let i = EDGE_STEPS; i >= 0; i--) {
    const x = (st.w * i) / EDGE_STEPS
    ctx.lineTo(x, y + Math.sin(i * 1.9 + t * 0.01) * (y - st.horizon) * 0.06)
  }
  ctx.closePath()
  ctx.clip()
  stamp(ctx, gr.rivers, 0, 0, 0, 1, k)
  ctx.restore()
}

/** O chão, as rachaduras que abrem na frente e a lava correndo para a câmera. */
export function drawEmberGround(ctx: CanvasRenderingContext2D, st: EmberStage, gr: EmberGround, t: number, k: number): void {
  stamp(ctx, gr.floor, 0, 0, 0, 1, k)
  ctx.globalCompositeOperation = 'lighter'
  stamp(ctx, gr.cracks, 0, 0, 0, 1, k * prog(t, 0, 350) * (0.7 + 0.3 * Math.sin(t * 0.03)))
  ctx.globalCompositeOperation = 'source-over'
  const front = lavaAt(t) * 1.08
  const end = frontIndex(gr.depth, front)
  if (front <= 0.001) return
  revealRivers(ctx, st, gr, depthY(st, front), t, k)
  ctx.globalCompositeOperation = 'lighter'
  // A crosta corre para a câmera (tracejado andando por cima do fio quente).
  ctx.setLineDash(DASH)
  ctx.lineDashOffset = -t * 0.18 * st.unit
  ctx.strokeStyle = '#fde68a'
  ctx.globalAlpha = 0.4 * k
  for (let i = 0; i < RIVERS; i++) {
    ctx.lineWidth = gr.widths[i][PTS - 1] * 0.2
    strokeMid(ctx, gr.mid[i], 3, end)
  }
  ctx.setLineDash(NO_DASH)
  for (let i = 0; i < RIVERS; i++) {
    const n = Math.min(PTS - 1, Math.round(end))
    drawSoft(ctx, '#fb923c', gr.mid[i][n * 2], gr.mid[i][n * 2 + 1], gr.widths[i][n] * 2.6, 0.9 * k)
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

const SHOCK_BANDS: [number, number, number, string, number][] = [
  [1, 0.15, 2.7, '#fecaca', 3],
  [0.95, 0.35, 2.95, '#f97316', 12],
  [0.86, 0.05, 1.85, '#7c2d12', 26]
]

/**
 * A onda de choque: só a frente da elipse (o lado da câmera), em três faixas
 * de raios e aberturas diferentes, nunca um anel fechado.
 */
export function drawShock(ctx: CanvasRenderingContext2D, st: EmberStage, t: number, k: number): void {
  const p = prog(t, SHOCK_FROM, SHOCK_TO)
  if (p <= 0 || p >= 1) return
  const e = easeOut(p)
  const rx = st.w * (0.1 + 1.1 * e)
  const ry = (st.h - st.horizon) * (0.05 + 1.3 * e ** 1.4)
  const a = (1 - p) * k
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  for (let i = 0; i < SHOCK_BANDS.length; i++) {
    const [scale, from, to, color, width] = SHOCK_BANDS[i]
    ctx.beginPath()
    ctx.ellipse(st.cx, st.horizon, rx * scale, ry * scale, 0, from, to)
    ctx.strokeStyle = color
    ctx.globalAlpha = a
    ctx.lineWidth = width * st.unit * (0.4 + 1.6 * e)
    ctx.stroke()
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}
