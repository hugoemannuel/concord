import { drawGlow, easeIn, prog } from './sceneKit'
import { stamp } from './sceneSprite'
import type { TideArt } from './tideArt'
import type { TideStage } from './tideStage'
import { BOLTS, FAR_FLASHES, flashAt } from './tideTimeline'

/**
 * Presságio do marco 40: céu e mar noturnos, duas camadas de nuvens que
 * acendem por dentro com os relâmpagos, vento, linhas do mar correndo para o
 * horizonte (o mar recua), raios bifurcados branco-dourados, névoa no pé da
 * onda e a chuva. Tudo com força `k` (stormAt) e sem alocar por quadro.
 */

const SEA_LINES = 10
const SEA_STEPS = 24
const BOLT_GLOW = '#fde68a'
const BOLT_CORE = '#fffbeb'
const SKY_FLASH = '#fff1d6'
/** Clarões dentro das nuvens (um por relâmpago). */
const CLOUD_GLOWS = 4
const CLOUD_FLASH_AT = [...FAR_FLASHES, ...BOLTS]

export interface Storm {
  /** Cada raio: polilinhas [x0, y0, x1, y1…], o tronco primeiro. */
  bolts: Float32Array[][]
  /** Onde cada relâmpago acende a nuvem por dentro: [x, y]… */
  glows: Float32Array
}

function boltLine(
  x: number,
  y: number,
  toX: number,
  toY: number,
  steps: number,
  jag: number,
  r: () => number
): Float32Array {
  const pts = new Float32Array((steps + 1) * 2)
  for (let i = 0; i <= steps; i++) {
    const k = i / steps
    const off = i === 0 || i === steps ? 0 : (r() - 0.5) * jag
    pts[i * 2] = x + (toX - x) * k + off
    pts[i * 2 + 1] = y + (toY - y) * k
  }
  return pts
}

/** Um raio: tronco do céu até a crista e dois galhos saindo dele. */
function makeBolt(st: TideStage, x: number, r: () => number): Float32Array[] {
  const end = st.horizon * (0.62 + r() * 0.12)
  const trunk = boltLine(x, -10, x + (r() - 0.5) * st.w * 0.12, end, 12, 46 * st.unit, r)
  const out = [trunk]
  for (let b = 0; b < 2; b++) {
    const at = 3 + Math.floor(r() * 6)
    const bx = trunk[at * 2]
    const by = trunk[at * 2 + 1]
    const dir = b === 0 ? -1 : 1
    out.push(
      boltLine(
        bx,
        by,
        bx + dir * (60 + r() * 90) * st.unit,
        by + (80 + r() * 110) * st.unit,
        6,
        26 * st.unit,
        r
      )
    )
  }
  return out
}

export function makeStorm(st: TideStage, r: () => number): Storm {
  const glows = new Float32Array(CLOUD_GLOWS * 2)
  for (let i = 0; i < CLOUD_GLOWS; i++) {
    glows[i * 2] = st.w * (0.15 + r() * 0.7)
    glows[i * 2 + 1] = st.horizon * (0.12 + r() * 0.3)
  }
  return { bolts: [makeBolt(st, st.w * 0.26, r), makeBolt(st, st.w * 0.76, r)], glows }
}

/** Cada relâmpago acende um pedaço das nuvens por dentro. */
function drawCloudGlows(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  storm: Storm,
  t: number,
  k: number
): void {
  for (let i = 0; i < CLOUD_GLOWS; i++) {
    const a = flashAt(t, CLOUD_FLASH_AT[i])
    if (a <= 0) continue
    drawGlow(ctx, SKY_FLASH, storm.glows[i * 2], storm.glows[i * 2 + 1], 220 * st.unit, a * k * 0.9)
  }
}

/** Quanto os relâmpagos (longe e perto) acendem o céu agora. */
export function stormFlash(t: number): number {
  let far = 0
  for (const at of FAR_FLASHES) far = Math.max(far, flashAt(t, at))
  return Math.max(far * 0.55, boltFlash(t))
}

export function boltFlash(t: number): number {
  let near = 0
  for (const at of BOLTS) near = Math.max(near, flashAt(t, at))
  return near
}

function strokeLine(ctx: CanvasRenderingContext2D, pts: Float32Array): void {
  ctx.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1])
}

function drawBolt(
  ctx: CanvasRenderingContext2D,
  bolt: Float32Array[],
  a: number,
  unit: number
): void {
  ctx.beginPath()
  for (const line of bolt) strokeLine(ctx, line)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = BOLT_GLOW
  ctx.globalAlpha = 0.28 * a
  ctx.lineWidth = 14 * unit
  ctx.stroke()
  ctx.strokeStyle = BOLT_CORE
  ctx.globalAlpha = a
  ctx.lineWidth = 2.6 * unit
  ctx.stroke()
  const trunk = bolt[0]
  drawGlow(ctx, BOLT_GLOW, trunk[trunk.length - 2], trunk[trunk.length - 1], 120 * unit, a * 0.8)
}

/** Linhas do mar: correm para o horizonte (o mar recuando antes da onda). */
function drawSea(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  t: number,
  k: number,
  flash: number,
  from: number
): void {
  const depth = st.h - st.horizon
  const flow = (t * 0.00055) % 1
  ctx.strokeStyle = '#6a9cf0'
  for (let i = 0; i < SEA_LINES; i++) {
    const p = (i + 1 - flow) / SEA_LINES
    const y = st.horizon + depth * p * p
    if (y < from) continue
    const amp = (1 + p * 7) * st.unit
    ctx.globalAlpha = k * (0.12 + 0.3 * p) * (1 + flash * 1.5)
    ctx.lineWidth = 0.6 + p * 2.2 * st.unit
    ctx.beginPath()
    for (let s = 0; s <= SEA_STEPS; s++) {
      const x = (s / SEA_STEPS) * st.w
      const yy = y + Math.sin((x * 0.012) / (0.3 + p) + t * 0.003 + i * 1.7) * amp
      if (s === 0) ctx.moveTo(x, yy)
      else ctx.lineTo(x, yy)
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

/** Céu, nuvens, raios e mar (atrás das ondas). */
export function drawStormBack(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  art: TideArt,
  storm: Storm,
  t: number,
  k: number
): void {
  const flash = stormFlash(t)
  stamp(ctx, art.night, 0, 0, 0, 1, k)
  const drift = (t * 0.012) % (st.w * 0.1)
  stamp(ctx, art.cloudsFar, drift * 0.4, st.horizon * 0.06, 0, 1, k)
  if (flash > 0) {
    ctx.globalCompositeOperation = 'lighter'
    drawCloudGlows(ctx, st, storm, t, k)
    ctx.globalCompositeOperation = 'source-over'
  }
  stamp(ctx, art.clouds, drift, 0, 0, 1, k)
  const wind = (t * 0.9 * st.unit) % st.w
  stamp(ctx, art.wind, -wind, 0, 0, 1, 0.6 * k)
  stamp(ctx, art.wind, st.w - wind, 0, 0, 1, 0.6 * k)
  if (flash > 0) {
    ctx.globalCompositeOperation = 'lighter'
    stamp(ctx, art.cloudsLit, drift, 0, 0, 1, k * flash * 0.8)
    ctx.globalAlpha = 0.12 * flash * k
    ctx.fillStyle = SKY_FLASH
    ctx.fillRect(0, 0, st.w, st.horizon)
    for (let i = 0; i < BOLTS.length; i++) {
      const a = flashAt(t, BOLTS[i])
      if (a > 0) drawBolt(ctx, storm.bolts[i], a * k, st.unit)
    }
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
  }
  drawSea(ctx, st, t, k, flash, st.horizon)
}

/** Pé da onda: desce do horizonte até a borda de baixo enquanto ela chega. */
export const waveBase = (st: TideStage, t: number): number =>
  st.horizon + (st.h - st.horizon) * easeIn(prog(t, 650, 1480)) * 1.05

/**
 * O mar na frente da onda: a linha de espuma do pé da onda vem na direção da
 * câmera e as linhas do mar continuam correndo embaixo dela.
 */
export function drawSeaFront(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  t: number,
  k: number
): void {
  const base = waveBase(st, t)
  if (base >= st.h) return
  drawSea(ctx, st, t, k, stormFlash(t), base + 6 * st.unit)
  // Névoa onde a onda bate no mar.
  ctx.globalCompositeOperation = 'lighter'
  const mist = (70 + (110 * (base - st.horizon)) / st.h) * st.unit
  for (let i = 0; i <= 6; i++) {
    const wob = Math.sin(i * 2.7 + t * 0.002)
    drawGlow(
      ctx,
      '#dbeafe',
      ((i + 0.3 * wob) / 6) * st.w,
      base - mist * (0.3 + 0.3 * wob),
      mist * (1.3 + 0.4 * wob),
      0.07 * k
    )
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.strokeStyle = '#e8f3ff'
  ctx.lineCap = 'round'
  for (const [width, alpha] of [
    [16, 0.18],
    [4, 0.75]
  ]) {
    ctx.globalAlpha = alpha * k
    ctx.lineWidth = width * st.unit * (1 + (base - st.horizon) / st.h)
    ctx.beginPath()
    for (let s = 0; s <= SEA_STEPS; s++) {
      const x = (s / SEA_STEPS) * st.w
      const y = base + Math.sin(x * 0.02 + t * 0.006) * 4 * st.unit
      if (s === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

/** Chuva na frente de tudo (o ladrilho desce em laço). */
export function drawRain(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  art: TideArt,
  t: number,
  k: number
): void {
  const off = (t * 1.5 * st.unit) % st.h
  const a = k * (0.55 + 0.35 * stormFlash(t))
  stamp(ctx, art.rain, -off * 0.28, off, 0, 1, a)
  stamp(ctx, art.rain, -(off - st.h) * 0.28, off - st.h, 0, 1, a)
}
