import { drawGlow, easeOut, prog, sparkle, window4 } from './sceneKit'
import type { TideStage } from './tideStage'
import { SHATTER_AT } from './tideTimeline'

/**
 * Segundo clímax do marco 40: no meio da varrida de brilho o número solta
 * estilhaços de safira que voam girando, com um clarão e um anel de choque.
 * Cada estilhaço é uma partícula do orçamento.
 */

const LIFE = 1000
const COLORS = ['#93c5fd', '#3b82f6', '#67e8f9', '#bfdbfe']

export interface Shards {
  x: Float32Array
  y: Float32Array
  vx: Float32Array
  vy: Float32Array
  spin: Float32Array
  size: Float32Array
}

export function makeShards(st: TideStage, n: number, r: () => number): Shards {
  const sh = {
    x: new Float32Array(n),
    y: new Float32Array(n),
    vx: new Float32Array(n),
    vy: new Float32Array(n),
    spin: new Float32Array(n),
    size: new Float32Array(n)
  }
  for (let i = 0; i < n; i++) {
    const dx = (r() - 0.5) * st.fontPx * 1.1
    const dy = (r() - 0.5) * st.fontPx * 0.7
    const a = Math.atan2(dy, dx) + (r() - 0.5) * 0.6
    const v = (0.45 + r() * 0.6) * st.unit
    sh.x[i] = st.cx + dx
    sh.y[i] = st.ny + dy
    sh.vx[i] = Math.cos(a) * v
    sh.vy[i] = Math.sin(a) * v - 0.15 * st.unit
    sh.spin[i] = (r() - 0.5) * 0.02
    sh.size[i] = (12 + r() * 14) * st.unit
  }
  return sh
}

/** Clarão no número e o anel de choque que sai dele. */
export function drawShatterRing(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  t: number,
  fade: number
): void {
  const p = prog(t, SHATTER_AT, SHATTER_AT + 700)
  if (p <= 0 || p >= 1) return
  ctx.globalCompositeOperation = 'lighter'
  const flash = window4(t, SHATTER_AT - 20, SHATTER_AT + 30, SHATTER_AT + 60, SHATTER_AT + 420)
  drawGlow(ctx, '#e0f2fe', st.cx, st.ny, st.fontPx * 1.5, 0.75 * flash * fade)
  ctx.strokeStyle = '#a5f3fc'
  for (let i = 0; i < 2; i++) {
    const q = prog(p, i * 0.12, 1)
    if (q <= 0) continue
    const radius = st.ringX * (0.4 + 1.6 * easeOut(q))
    ctx.globalAlpha = (1 - q) * 0.85 * fade
    ctx.lineWidth = ((10 - i * 5) * (1 - q) + 1) * st.unit
    ctx.beginPath()
    ctx.ellipse(st.cx, st.ny, radius, radius * 0.62, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

export function drawShards(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  sh: Shards,
  t: number,
  fade: number
): void {
  const lt = t - SHATTER_AT
  if (lt <= 0 || lt >= LIFE) return
  const d = 350 * (1 - Math.exp(-lt / 350))
  const fall = 0.0003 * lt * lt * st.unit
  const a = (1 - prog(lt, LIFE * 0.5, LIFE)) * fade
  ctx.lineWidth = 1.2 * st.unit
  ctx.strokeStyle = '#ffffff'
  for (let i = 0; i < sh.x.length; i++) {
    const s = sh.size[i]
    ctx.save()
    ctx.translate(sh.x[i] + sh.vx[i] * d, sh.y[i] + sh.vy[i] * d + fall)
    ctx.rotate(sh.spin[i] * lt + i)
    ctx.globalAlpha = a
    ctx.fillStyle = COLORS[i % COLORS.length]
    ctx.beginPath()
    ctx.moveTo(0, -s)
    ctx.lineTo(s * 0.55, s * 0.15)
    ctx.lineTo(0, s * 0.8)
    ctx.lineTo(-s * 0.5, s * 0.05)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
    if (i % 3 === 0)
      sparkle(
        ctx,
        sh.x[i] + sh.vx[i] * d,
        sh.y[i] + sh.vy[i] * d + fall,
        s * 0.9,
        '#ffffff',
        a * 0.8,
        t * 0.003
      )
  }
  ctx.globalAlpha = 1
}
