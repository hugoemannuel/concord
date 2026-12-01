import { drawGlow, hexA, sparkle } from './sceneKit'
import { makeSprite, type Sprite } from './sceneSprite'
import type { LumenStage } from './lumenStage'
import { SPECTRUM } from './lumenRefraction'
import { dustAt, DUST_FROM, NOVA_AT } from './lumenTimeline'

/**
 * Ato 7 do marco 70: poeira de diamante caindo e girando (estrelinhas de
 * tamanhos diferentes, piscando) e cáusticas de arco-íris passeando pela
 * tela: uma peça de luz ondulada pré-desenhada, carimbada duas vezes.
 */

const CAUSTIC_RES = 0.75

export interface Dust {
  x: Float32Array
  y: Float32Array
  vy: Float32Array
  sway: Float32Array
  size: Float32Array
  phase: Float32Array
  color: Uint8Array
  caustic: Sprite
}

const DUST_COLORS = ['#ffffff', '#cffafe', '#67e8f9', ...SPECTRUM]

/**
 * Cáusticas: arcos curtos de arco-íris (as sete cores em ordem, lado a lado),
 * como a luz de um diamante batendo numa parede, espalhados pela peça.
 */
function paintCaustic(g: CanvasRenderingContext2D, w: number, h: number, r: () => number): void {
  g.globalCompositeOperation = 'lighter'
  g.lineCap = 'round'
  const m = Math.min(w, h)
  const band = m * 0.01
  for (let i = 0; i < 16; i++) {
    const rad = m * (0.08 + r() * 0.14)
    // O arco inteiro (com as faixas de cor) cabe dentro da peça.
    const edge = rad + band * 12
    const x = edge + r() * Math.max(1, w - edge * 2)
    const y = edge + r() * Math.max(1, h - edge * 2)
    const a0 = r() * Math.PI * 2
    const span = 0.25 + r() * 0.5
    const k = 0.6 + r() * 0.8
    for (let c = 0; c < SPECTRUM.length; c++) {
      const rr = rad + (c - 3) * band * k
      g.strokeStyle = hexA(SPECTRUM[c], 0.16)
      g.lineWidth = band * k * 3
      g.beginPath()
      g.arc(x, y, rr, a0, a0 + span)
      g.stroke()
      g.strokeStyle = hexA(SPECTRUM[c], 0.55)
      g.lineWidth = band * k
      g.beginPath()
      g.arc(x, y, rr, a0 + 0.04, a0 + span - 0.04)
      g.stroke()
    }
  }
}

export function makeDust(st: LumenStage, n: number, r: () => number): Dust {
  const make = (f: () => number): Float32Array => Float32Array.from({ length: n }, f)
  const cw = st.w * 1.1
  const ch = Math.max(st.h * 0.6, st.w * 0.45)
  return {
    x: make(() => r() * st.w),
    y: make(() => -st.h * 0.15 + r() * st.h * 0.75),
    vy: make(() => (0.04 + r() * 0.07) * st.unit),
    sway: make(() => (8 + r() * 18) * st.unit),
    size: make(() => (4 + r() * r() * 12) * st.unit),
    phase: make(() => r() * Math.PI * 2),
    color: Uint8Array.from({ length: n }, () =>
      r() < 0.75 ? Math.floor(r() * 3) : 3 + Math.floor(r() * SPECTRUM.length)
    ),
    caustic: makeSprite(0, 0, cw, ch, CAUSTIC_RES, (g) => paintCaustic(g, cw, ch, r))
  }
}

export function drawCaustics(
  ctx: CanvasRenderingContext2D,
  st: LumenStage,
  d: Dust,
  t: number,
  fade: number
): void {
  const on = dustAt(t) * fade
  if (on <= 0 || !d.caustic.canvas) return
  const lt = t - DUST_FROM
  ctx.globalCompositeOperation = 'lighter'
  for (let k = 0; k < 2; k++) {
    const x = -st.w * 0.05 + (k ? -1 : 1) * (lt * 0.05 - st.w * 0.04)
    const y = st.h * (k ? 0.5 : 0.08) + (k ? -1 : 1) * lt * 0.03
    ctx.globalAlpha = on * 0.32
    ctx.drawImage(d.caustic.canvas, x, y, d.caustic.w, d.caustic.h)
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

export function drawDust(
  ctx: CanvasRenderingContext2D,
  st: LumenStage,
  d: Dust,
  t: number,
  fade: number
): void {
  const on = dustAt(t) * fade
  if (on <= 0) return
  const lt = t - NOVA_AT
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < d.x.length; i++) {
    const y = d.y[i] + lt * d.vy[i]
    const x = d.x[i] + Math.sin(lt * 0.002 + d.phase[i]) * d.sway[i]
    const tw = 0.45 + 0.55 * Math.sin(lt * 0.012 + d.phase[i] * 3) ** 2
    const c = DUST_COLORS[d.color[i]]
    if (d.size[i] > 8 * st.unit) drawGlow(ctx, c, x, y, d.size[i] * 1.8, 0.5 * on * tw)
    sparkle(
      ctx,
      x,
      y,
      d.size[i] * tw,
      d.color[i] < 3 ? '#ffffff' : c,
      on * tw,
      lt * 0.003 + d.phase[i]
    )
  }
  ctx.globalCompositeOperation = 'source-over'
}
