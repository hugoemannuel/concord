import { drawGlow } from './sceneKit'
import type { EmberStage } from './emberStage'
import { ASH_FROM, BURN_TO, EMBER_IMPACT_MS, NOVA_AT, POUR } from './emberTimeline'
import { surfaceY } from './emberPour'

/**
 * As partículas da cena (o orçamento): brasas que sobem da planície nos três
 * primeiros atos e voltam caindo devagar com as cinzas no fim; e faíscas que
 * saltam das bordas do papel queimando, do metal derramado e da nova.
 */

const COLORS = ['#fde68a', '#fb923c', '#f87171', '#fbbf24']

export interface Motes {
  x: Float32Array
  phase: Float32Array
  speed: Float32Array
  size: Float32Array
}

export function makeMotes(n: number, r: () => number): Motes {
  const m: Motes = {
    x: new Float32Array(n),
    phase: new Float32Array(n),
    speed: new Float32Array(n),
    size: new Float32Array(n)
  }
  for (let i = 0; i < n; i++) {
    m.x[i] = r()
    m.phase[i] = r()
    m.speed[i] = 0.6 + r() * 0.8
    m.size[i] = 0.6 + r() * 1.2
  }
  return m
}

function mote(ctx: CanvasRenderingContext2D, st: EmberStage, x: number, y: number, s: number, color: string, a: number): void {
  drawGlow(ctx, color, x, y, 4.5 * s * st.unit, a)
  ctx.globalAlpha = a
  ctx.fillStyle = '#fff7d6'
  const d = 1.6 * s * st.unit
  ctx.fillRect(x - d / 2, y - d / 2, d, d)
}

/** Chuva de cinza: o ladrilho de riscos desliza na diagonal pela tela toda. */
export function drawAshRain(ctx: CanvasRenderingContext2D, st: EmberStage, ash: CanvasPattern | null, t: number, a: number): void {
  if (!ash || a <= 0.01) return
  const ox = (t * 0.03) % 256
  const oy = (t * 0.12) % 256
  ctx.save()
  ctx.translate(-ox, oy - 256)
  ctx.globalAlpha = a
  ctx.fillStyle = ash
  ctx.fillRect(ox, 256 - oy, st.w, st.h)
  ctx.restore()
}

/** Brasas subindo da planície (0 → impacto) e caindo com as cinzas no fim. */
export function drawMotes(ctx: CanvasRenderingContext2D, st: EmberStage, m: Motes, t: number, k: number, fade: number): void {
  const n = m.x.length
  ctx.globalCompositeOperation = 'lighter'
  if (k > 0 && t < BURN_TO) {
    for (let i = 0; i < n; i++) {
      const ph = (m.phase[i] + (t * 0.00045 * m.speed[i])) % 1
      const x = m.x[i] * st.w + Math.sin(ph * 9 + i) * 24 * st.unit + ph * st.w * 0.05
      const y = st.h * (1.02 - ph * 0.95)
      mote(ctx, st, x, y, m.size[i], COLORS[i & 3], k * Math.sin(ph * Math.PI))
    }
  }
  if (t >= ASH_FROM) {
    const lt = t - ASH_FROM
    const a = Math.min(1, lt / 400) * fade
    for (let i = 0; i < n; i++) {
      // Três profundidades: as perto (i % 6 == 0) caem mais rápido, grandes e borradas.
      const near = i % 6 === 0 ? 2.6 : 1
      const y = st.h * (m.phase[i] * 0.9 - 0.1) + lt * 0.05 * m.speed[i] * st.unit * near
      const x = m.x[i] * st.w + Math.sin(lt * 0.002 * m.speed[i] + i) * 30 * st.unit
      if (i % 3 === 0) mote(ctx, st, x, y, m.size[i] * 0.8 * near, COLORS[i & 3], a * (near > 1 ? 0.6 : 0.9))
      else ashFlake(ctx, st, x, y, m.size[i], lt * 0.003 + i, a)
    }
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

function ashFlake(ctx: CanvasRenderingContext2D, st: EmberStage, x: number, y: number, s: number, rot: number, a: number): void {
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 0.7 * a
  ctx.fillStyle = '#9ca3af'
  const d = 3 * s * st.unit
  ctx.fillRect(x - d / 2, y - (d / 2) * Math.abs(Math.cos(rot)), d, d * Math.abs(Math.cos(rot)) + 0.6)
  ctx.globalCompositeOperation = 'lighter'
}

/** Origem (x, y) e velocidade de uma faísca fora da nova, num objeto reaproveitado. */
const from = { x: 0, y: 0, v: 0 }
function sparkFrom(st: EmberStage, m: Motes, i: number, t: number): void {
  from.v = 0.32 * m.speed[i] * st.unit
  if (t >= BURN_TO) {
    // Do ponto onde o fio de metal bate.
    from.x = st.cx
    from.y = surfaceY(st, t)
    from.v *= 0.8
  } else {
    // Das bordas do papel queimando, espalhadas pela tela.
    from.x = st.w * m.x[i]
    from.y = st.h * m.phase[i]
  }
}

/** Faíscas da nova: explodem do número para todos os lados. */
function novaSparks(ctx: CanvasRenderingContext2D, st: EmberStage, m: Motes, t: number, fade: number, g: number): void {
  const lt = (t - NOVA_AT) % 1100
  for (let i = 0; i < m.x.length; i++) {
    const ang = m.x[i] * Math.PI * 2
    const v = 0.55 * m.speed[i] * st.unit
    const x = st.cx + Math.cos(ang) * v * lt
    const y = st.ny + Math.sin(ang) * v * lt + g * lt * lt
    mote(ctx, st, x, y, m.size[i] * 1.2, COLORS[i & 3], fade * (1 - lt / 1100))
  }
}

/**
 * Faíscas: saltam dos buracos do papel no impacto, depois do ponto onde o
 * fio de metal bate e, na nova, explodem do número.
 */
export function drawSparks(ctx: CanvasRenderingContext2D, st: EmberStage, m: Motes, t: number, fade: number): void {
  if (m.x.length === 0 || t < EMBER_IMPACT_MS) return
  ctx.globalCompositeOperation = 'lighter'
  const g = st.h * 0.0000022
  if (t >= NOVA_AT) novaSparks(ctx, st, m, t, fade, g)
  else {
    const at = t < BURN_TO ? EMBER_IMPACT_MS : POUR[0] + 120
    for (let i = 0; i < m.x.length; i++) {
      const cycle = 520 + 300 * m.speed[i]
      const lt = (t - at + m.phase[i] * cycle) % cycle
      const ang = m.x[i] * Math.PI * 2
      sparkFrom(st, m, i, t)
      const x = from.x + Math.cos(ang) * from.v * lt
      const y = from.y - (Math.abs(Math.sin(ang)) * from.v + 0.12 * st.unit) * lt + g * lt * lt
      mote(ctx, st, x, y, m.size[i] * 0.8, COLORS[i & 3], fade * 0.9 * (1 - lt / cycle))
    }
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}
