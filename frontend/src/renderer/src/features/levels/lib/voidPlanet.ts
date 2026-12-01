import { easeIn, easeInOut, prog } from './sceneKit'
import { DISK_OUT, EMBER, HOT, ORANGE } from './voidArt'
import { LEAN, TILT } from './voidHole'
import { makeMoonArt, makePlanetArt, type BodyArt } from './voidPlanetArt'
import type { VoidStage } from './voidStage'
import { SPAG_FROM, SPAG_TO } from './voidTimeline'

/**
 * Planeta e lua do marco 80 sendo despedaçados: a peça estica para o buraco
 * e encolhe enquanto solta fios finos pelo lado de perto. Cada fio faz uma
 * curva até a borda do disco e entra em órbita, espiralando até a sombra e
 * esquentando no caminho (como uma estrela rasgada por maré).
 */

const POINTS = 24
/** Fração do fio que é a curva até o disco (o resto é a órbita). */
const SPLIT = 0.32
const TURNS = 1.25
const THREAD_COLORS = ['#9dbcff', '#4cc3b4', '#eef4ff', '#6b8ff0', '#b8d0ff'] as const

interface Body {
  art: BodyArt
  x: number
  y: number
  toHole: number
  from: number
  to: number
  /** Por fio: início (x, y), controle (x, y), entrada no disco (x, y), ângulo de entrada, atraso. */
  fil: Float32Array
  count: number
}

export interface Bodies {
  planet: Body
  moon: Body
}

const FIL = 8

/** Ponto do disco (raio, ângulo no plano dele) na tela. */
function onDisk(st: VoidStage, rad: number, a: number, out: Float32Array): void {
  const lx = Math.cos(a) * rad
  const ly = Math.sin(a) * rad * TILT
  const c = Math.cos(LEAN)
  const s = Math.sin(LEAN)
  out[0] = st.cx + lx * c - ly * s
  out[1] = st.ny + lx * s + ly * c
}

const pt = new Float32Array(2)

function makeBody(
  st: VoidStage,
  art: BodyArt,
  x: number,
  y: number,
  count: number,
  from: number,
  to: number,
  r: () => number
): Body {
  const toHole = Math.atan2(st.ny - y, st.cx - x)
  const fil = new Float32Array(count * FIL)
  const rE = st.rs * DISK_OUT * 0.88
  for (let i = 0; i < count; i++) {
    const side = count > 1 ? (i / (count - 1)) * 2 - 1 : 0
    const p0x = x + Math.cos(toHole) * art.r * 0.8 - Math.sin(toHole) * side * art.r * 0.5
    const p0y = y + Math.sin(toHole) * art.r * 0.8 + Math.cos(toHole) * side * art.r * 0.5
    const aE = Math.atan2(p0y - st.ny, p0x - st.cx) + 0.9 + side * 0.25
    onDisk(st, rE, aE, pt)
    const ex = pt[0]
    const ey = pt[1]
    onDisk(st, rE, aE - 0.05, pt)
    const tx = ex - pt[0]
    const ty = ey - pt[1]
    const tl = Math.hypot(tx, ty) || 1
    const reach = Math.hypot(ex - p0x, ey - p0y) * 0.6
    fil.set([p0x, p0y, ex - (tx / tl) * reach, ey - (ty / tl) * reach, ex, ey, aE, r()], i * FIL)
  }
  return { art, x, y, toHole, from, to, fil, count }
}

export function makeBodies(st: VoidStage, r: () => number): Bodies {
  const toP = Math.atan2(st.ny - st.py, st.cx - st.px)
  const toM = Math.atan2(st.ny - st.my, st.cx - st.mx)
  const planet = makePlanetArt(st.pr, toP, r)
  const moon = makeMoonArt(st.mr, toM, r)
  return {
    planet: makeBody(st, planet, st.px, st.py, 9, SPAG_FROM + 200, SPAG_TO, r),
    moon: makeBody(st, moon, st.mx, st.my, 4, SPAG_FROM, SPAG_FROM + 900, r)
  }
}

/** Ponto `u` (0 = corpo, 1 = sombra) do fio `i`. */
function threadPoint(st: VoidStage, b: Body, i: number, u: number, out: Float32Array): void {
  const f = b.fil
  const o = i * FIL
  if (u < SPLIT) {
    const v = u / SPLIT
    const w = 1 - v
    out[0] = w * w * f[o] + 2 * w * v * f[o + 2] + v * v * f[o + 4]
    out[1] = w * w * f[o + 1] + 2 * w * v * f[o + 3] + v * v * f[o + 5]
    return
  }
  const v = (u - SPLIT) / (1 - SPLIT)
  const rE = st.rs * DISK_OUT * 0.88
  onDisk(st, rE + (st.rs * 1.04 - rE) * v ** 1.1, f[o + 6] + v * Math.PI * 2 * TURNS, out)
}

function strokeThread(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  b: Body,
  i: number,
  u0: number,
  u1: number
): void {
  if (u1 - u0 < 0.004) return
  ctx.beginPath()
  for (let k = 0; k <= POINTS; k++) {
    threadPoint(st, b, i, u0 + ((u1 - u0) * k) / POINTS, pt)
    if (k === 0) ctx.moveTo(pt[0], pt[1])
    else ctx.lineTo(pt[0], pt[1])
  }
  ctx.stroke()
}

/** Um fio: brilho largo e núcleo fino; a parte em órbita em brasa. */
function drawThread(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  b: Body,
  i: number,
  t: number,
  alpha: number
): void {
  const lag = b.fil[i * FIL + 7]
  const span = b.to - b.from
  const head = easeInOut(prog(t, b.from + span * 0.08 * lag, b.from + span * (0.62 + 0.15 * lag)))
  const tail = prog(t, b.from + span * (0.55 + 0.1 * lag), b.to) ** 1.4
  if (head <= 0 || tail >= 1) return
  const width = b.art.r * 0.032 * (1 - Math.abs((i / Math.max(1, b.count - 1)) * 2 - 1) * 0.5)
  const cool = Math.min(head, SPLIT + 0.12)
  const hot = Math.max(tail, SPLIT)
  ctx.globalAlpha = alpha * 0.16
  ctx.lineWidth = width * 3.5
  ctx.strokeStyle = THREAD_COLORS[i % THREAD_COLORS.length]
  strokeThread(ctx, st, b, i, tail, cool)
  ctx.strokeStyle = EMBER
  strokeThread(ctx, st, b, i, hot, head)
  ctx.globalAlpha = alpha * 0.65
  ctx.lineWidth = Math.max(0.7, width)
  ctx.strokeStyle = THREAD_COLORS[(i + 2) % THREAD_COLORS.length]
  strokeThread(ctx, st, b, i, tail, cool)
  ctx.strokeStyle = i % 2 ? HOT : ORANGE
  strokeThread(ctx, st, b, i, hot, head)
}

export function drawThreads(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  bodies: Bodies,
  t: number,
  alpha: number
): void {
  if (alpha <= 0.002) return
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const b of [bodies.moon, bodies.planet]) {
    if (t < b.from) continue
    for (let i = 0; i < b.count; i++) drawThread(ctx, st, b, i, t, alpha)
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** O corpo: estica para o buraco, encolhe e deixa um rastro de cópias esticadas. */
function drawBody(ctx: CanvasRenderingContext2D, b: Body, t: number, glow: number): void {
  const s = prog(t, b.from, b.to)
  const alpha = 1 - prog(s, 0.62, 0.92)
  if (alpha <= 0.002) return
  const R = b.art.r
  const pull = easeIn(s)
  const stretch = 1 + 0.6 * pull
  const size = 1 - 0.65 * prog(s, 0.2, 0.92)
  ctx.save()
  // Já na deriva o corpo escorrega devagar para o ponto (a gravidade chegando).
  const go = R * 0.5 * pull + t * 0.012
  ctx.translate(b.x + Math.cos(b.toHole) * go, b.y + Math.sin(b.toHole) * go)
  ctx.rotate(b.toHole)
  ctx.scale(stretch * size, size / Math.sqrt(stretch))
  for (let k = s > 0.1 ? 2 : 0; k >= 0; k--) {
    ctx.globalAlpha = alpha * (k === 0 ? 1 : 0.22 / k)
    ctx.globalCompositeOperation = k === 0 ? 'source-over' : 'lighter'
    const dx = k * R * 0.35 * pull
    if (b.art.body.canvas)
      ctx.drawImage(b.art.body.canvas, b.art.body.x + dx, b.art.body.y, b.art.body.w, b.art.body.h)
    else b.art.body.paint(ctx)
  }
  if (glow > 0.002 && b.art.rim.canvas) {
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = alpha * glow
    ctx.drawImage(b.art.rim.canvas, b.art.rim.x, b.art.rim.y, b.art.rim.w, b.art.rim.h)
  }
  ctx.restore()
}

export function drawBodies(
  ctx: CanvasRenderingContext2D,
  bodies: Bodies,
  t: number,
  glow: number
): void {
  drawBody(ctx, bodies.moon, t, glow)
  drawBody(ctx, bodies.planet, t, glow)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
