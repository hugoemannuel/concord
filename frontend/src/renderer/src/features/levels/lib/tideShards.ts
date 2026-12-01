import { prog, sparkle } from './sceneKit'
import type { TideStage } from './tideStage'
import { SHATTER_AT } from './tideTimeline'

/**
 * Segundo clímax do marco 40: no meio da varrida de brilho o número solta
 * estilhaços de safira que voam girando (o clarão e os arcos ficam em
 * tideRings). Cada estilhaço é uma partícula do orçamento.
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
