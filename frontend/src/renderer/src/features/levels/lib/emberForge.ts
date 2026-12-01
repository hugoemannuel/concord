import { drawGlow } from './sceneKit'
import { makeSprite, stamp, type Sprite } from './sceneSprite'
import { dither } from './emberGlow'
import type { EmberStage } from './emberStage'
import { EMBER_IMPACT_MS } from './emberTimeline'

/**
 * A forja atrás do papel queimado é o bucho do vulcão: paredes de rocha
 * acesas por baixo, cascatas de lava descendo pelos lados e, lá em cima, a
 * boca da cratera aberta para o céu violeta, onde cai a chuva de meteoros. O
 * ar treme de calor (o fundo é copiado em faixas que ondulam).
 */

const STRIPS = 18
const OPEN_PTS = 16
const FALLS = 4
const FALL_PTS = 10
const DASH = [44, 28]
const NO_DASH: number[] = []

export interface Forge {
  back: Sprite
  /** Boca da cratera (x, y por vértice), para recortar os meteoros. */
  open: Float32Array
  /** Cascatas: pontos (x, y) e largura de cada uma. */
  falls: Float32Array[]
  fallW: Float32Array
  /** Meteoros: início, período, x de partida (fração), comprimento. */
  mAt: Float32Array
  mPer: Float32Array
  mX: Float32Array
  mLen: Float32Array
}

function makeOpening(st: EmberStage, r: () => number): Float32Array {
  const pts = new Float32Array(OPEN_PTS * 2)
  const rx = st.w * 0.4
  const ry = Math.min(st.h * 0.26, st.w * 0.3)
  for (let i = 0; i < OPEN_PTS; i++) {
    const a = (i / OPEN_PTS) * Math.PI * 2
    const j = 1 + (r() - 0.5) * 0.18
    pts[i * 2] = st.cx + Math.cos(a) * rx * j
    pts[i * 2 + 1] = st.h * 0.02 + Math.sin(a) * ry * j
  }
  return pts
}

function makeFall(st: EmberStage, r: () => number, i: number): Float32Array {
  const pts = new Float32Array(FALL_PTS * 2)
  const side = i < FALLS / 2 ? -1 : 1
  const x0 = st.cx + side * st.w * (0.3 + 0.14 * (i % 2) + r() * 0.04)
  const y0 = st.h * (0.18 + r() * 0.12)
  for (let k = 0; k < FALL_PTS; k++) {
    const v = k / (FALL_PTS - 1)
    pts[k * 2] = x0 + side * v * st.w * 0.03 + Math.sin(v * 7 + i) * st.w * 0.012
    pts[k * 2 + 1] = y0 + (st.h * 1.02 - y0) * v
  }
  return pts
}

function tracePts(g: CanvasRenderingContext2D, pts: Float32Array, close: boolean): void {
  g.beginPath()
  g.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
  if (close) g.closePath()
}

/** Contorno liso da boca da cratera (curvas pelos pontos médios). */
function traceOpening(g: CanvasRenderingContext2D, pts: Float32Array): void {
  const n = pts.length / 2
  g.beginPath()
  g.moveTo((pts[0] + pts[2]) / 2, (pts[1] + pts[3]) / 2)
  for (let i = 1; i <= n; i++) {
    const a = i % n
    const b = (i + 1) % n
    g.quadraticCurveTo(pts[a * 2], pts[a * 2 + 1], (pts[a * 2] + pts[b * 2]) / 2, (pts[a * 2 + 1] + pts[b * 2 + 1]) / 2)
  }
  g.closePath()
}

/** Cascata: fita que alarga descendo (do fio no alto ao leque embaixo). */
function traceFall(g: CanvasRenderingContext2D, pts: Float32Array, w: number): void {
  const n = pts.length / 2
  g.beginPath()
  for (let k = 0; k < n; k++) g.lineTo(pts[k * 2] - w * (0.25 + 1.8 * (k / (n - 1)) ** 2), pts[k * 2 + 1])
  for (let k = n - 1; k >= 0; k--) g.lineTo(pts[k * 2] + w * (0.25 + 1.8 * (k / (n - 1)) ** 2), pts[k * 2 + 1])
  g.closePath()
}

function paintWalls(g: CanvasRenderingContext2D, st: EmberStage, open: Float32Array, r: () => number): void {
  const rock = g.createLinearGradient(0, 0, 0, st.h)
  rock.addColorStop(0, '#0c0507')
  rock.addColorStop(0.6, '#1c0908')
  rock.addColorStop(1, '#3a0f08')
  g.fillStyle = rock
  g.fillRect(0, 0, st.w, st.h)
  // Estratos da rocha, mais quentes embaixo.
  for (let i = 0; i < 70; i++) {
    const y = r() * st.h
    const x = r() * st.w
    const len = st.w * (0.05 + r() * 0.15)
    g.beginPath()
    g.moveTo(x, y)
    g.quadraticCurveTo(x + len / 2, y + (r() - 0.5) * 20, x + len, y + (r() - 0.5) * 10)
    g.strokeStyle = y > st.h * 0.55 && i % 2 ? 'rgba(154,52,18,.45)' : 'rgba(0,0,0,.55)'
    g.lineWidth = 1 + r() * 3
    g.stroke()
  }
  const floor = g.createRadialGradient(st.cx, st.h * 1.1, 0, st.cx, st.h * 1.1, st.h * 0.9)
  floor.addColorStop(0, 'rgba(251,146,60,.55)')
  floor.addColorStop(0.5, 'rgba(185,28,28,.2)')
  floor.addColorStop(1, 'rgba(185,28,28,0)')
  g.fillStyle = floor
  g.fillRect(0, 0, st.w, st.h)
  // A boca da cratera: céu violeta com estrelas, borda acesa.
  traceOpening(g, open)
  const sky = g.createLinearGradient(0, 0, 0, st.h * 0.28)
  sky.addColorStop(0, '#07040f')
  sky.addColorStop(0.7, '#1e0d33')
  sky.addColorStop(1, '#3b1a4a')
  g.fillStyle = sky
  g.fill()
  g.save()
  g.clip()
  for (let i = 0; i < 70; i++) {
    g.globalAlpha = 0.25 + r() * 0.6
    g.fillStyle = i % 4 === 0 ? '#c4b5fd' : '#fde68a'
    g.fillRect(r() * st.w, r() * st.h * 0.28, 1.5, 1.5)
  }
  g.globalAlpha = 1
  g.restore()
  traceOpening(g, open)
  g.shadowColor = '#ea580c'
  g.shadowBlur = 14
  g.strokeStyle = '#c2410c'
  g.lineWidth = 3
  g.stroke()
  g.shadowBlur = 0
}

function paintFalls(g: CanvasRenderingContext2D, st: EmberStage, falls: Float32Array[], fallW: Float32Array, res: number): void {
  for (let i = 0; i < FALLS; i++) {
    const pts = falls[i]
    traceFall(g, pts, fallW[i])
    g.shadowColor = '#dc2626'
    g.shadowBlur = 36 * res
    g.fillStyle = '#c2410c'
    g.fill()
    g.shadowBlur = 0
    traceFall(g, pts, fallW[i] * 0.55)
    g.fillStyle = '#fb923c'
    g.fill()
    traceFall(g, pts, fallW[i] * 0.18)
    g.fillStyle = '#fef3c7'
    g.fill()
    const n = pts.length / 2 - 1
    const pool = g.createRadialGradient(pts[n * 2], st.h, 0, pts[n * 2], st.h, fallW[i] * 5)
    pool.addColorStop(0, 'rgba(253,186,116,.7)')
    pool.addColorStop(1, 'rgba(234,88,12,0)')
    g.fillStyle = pool
    g.fillRect(pts[n * 2] - fallW[i] * 5, st.h - fallW[i] * 5, fallW[i] * 10, fallW[i] * 5)
  }
}

export function makeForge(st: EmberStage, n: number, r: () => number): Forge {
  const u = st.unit
  const open = makeOpening(st, r)
  const falls: Float32Array[] = []
  const fallW = new Float32Array(FALLS)
  for (let i = 0; i < FALLS; i++) {
    falls.push(makeFall(st, r, i))
    fallW[i] = (14 + r() * 10) * u
  }
  const res = 0.5
  const back = makeSprite(0, 0, st.w, st.h, res, (g) => {
    paintWalls(g, st, open, r)
    paintFalls(g, st, falls, fallW, res)
    if (g.canvas) dither(g, g.canvas.width, g.canvas.height, 0)
  })
  const f: Forge = {
    back,
    open,
    falls,
    fallW,
    mAt: new Float32Array(n),
    mPer: new Float32Array(n),
    mX: new Float32Array(n),
    mLen: new Float32Array(n)
  }
  for (let i = 0; i < n; i++) {
    f.mAt[i] = EMBER_IMPACT_MS + r() * 600
    f.mPer[i] = 650 + r() * 550
    f.mX[i] = r()
    f.mLen[i] = (70 + r() * 130) * u
  }
  return f
}

/** Fundo com o ar tremendo (faixas deslocadas), as cascatas correndo e os meteoros. */
export function drawForgeBack(ctx: CanvasRenderingContext2D, st: EmberStage, f: Forge, t: number, k: number): void {
  const sp = f.back
  if (sp.canvas) {
    const sh = sp.canvas.height / STRIPS
    const dh = st.h / STRIPS
    ctx.globalAlpha = k
    for (let i = 0; i < STRIPS; i++) {
      const dx = Math.sin(i * 0.9 + t * 0.012) * 4 * st.unit * (0.3 + i / STRIPS)
      ctx.drawImage(sp.canvas, 0, i * sh, sp.canvas.width, sh, dx - 6, i * dh, st.w + 12, dh + 1)
    }
  } else stamp(ctx, sp, 0, 0, 0, 1, k)
  ctx.globalCompositeOperation = 'lighter'
  ctx.setLineDash(DASH)
  ctx.lineDashOffset = -t * 0.35 * st.unit
  ctx.strokeStyle = '#fde68a'
  ctx.globalAlpha = 0.25 * k
  for (let i = 0; i < FALLS; i++) {
    tracePts(ctx, f.falls[i], false)
    ctx.lineWidth = f.fallW[i] * 0.5
    ctx.stroke()
  }
  ctx.setLineDash(NO_DASH)
  ctx.globalCompositeOperation = 'source-over'
  ctx.save()
  traceOpening(ctx, f.open)
  ctx.clip()
  drawMeteors(ctx, st, f, t, k)
  ctx.restore()
  ctx.globalAlpha = 1
}

function drawMeteors(ctx: CanvasRenderingContext2D, st: EmberStage, f: Forge, t: number, k: number): void {
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  const span = st.w * 0.8
  for (let i = 0; i < f.mAt.length; i++) {
    const lt = t - f.mAt[i]
    if (lt < 0) continue
    const ph = (lt % f.mPer[i]) / f.mPer[i]
    const x = st.cx - span * 0.2 + span * (f.mX[i] - 0.5) - ph * st.w * 0.3
    const y = -10 + ph * st.h * 0.3
    const tx = x + f.mLen[i] * 0.8
    const ty = y - f.mLen[i] * 0.6
    const a = k * Math.sin(ph * Math.PI)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(tx, ty)
    ctx.strokeStyle = i % 3 === 0 ? '#a78bfa' : '#f97316'
    ctx.globalAlpha = 0.6 * a
    ctx.lineWidth = 4 * st.unit
    ctx.stroke()
    ctx.strokeStyle = '#fef3c7'
    ctx.globalAlpha = a
    ctx.lineWidth = 1.4 * st.unit
    ctx.stroke()
    drawGlow(ctx, '#fde68a', x, y, 12 * st.unit, a)
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}
