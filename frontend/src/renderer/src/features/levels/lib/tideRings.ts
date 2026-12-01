import { drawGlow, easeOut, prog, window4 } from './sceneKit'
import type { TideStage } from './tideStage'
import {
  CALM_RINGS_FROM,
  SHATTER_AT,
  SHATTER_RING,
  TIDE_IMPACT_MS,
  TITLE_RING
} from './tideTimeline'

/**
 * Os anéis da cena do marco 40, todos num lugar só para não virarem um
 * alvo: arcos incompletos que giram, com espessura e opacidade diferentes em
 * cada momento, e nunca dois em volta do número ao mesmo tempo (o choque do
 * impacto, a entrada do título, o estilhaço e as ondinhas da calmaria).
 */

const TAU = Math.PI * 2

/** `count` arcos de `span` rad, igualmente espaçados a partir de `rot`, numa elipse. */
function strokeArcs(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot: number,
  count: number,
  span: number
): void {
  ctx.beginPath()
  for (let k = 0; k < count; k++) {
    const a = rot + (k * TAU) / count
    ctx.moveTo(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry)
    ctx.ellipse(cx, cy, rx, ry, 0, a, a + span)
  }
  ctx.stroke()
}

/** Choque do impacto: três arcos largos e fracos e três finos e vivos, girando ao abrir. */
export function drawImpactRing(ctx: CanvasRenderingContext2D, st: TideStage, t: number): void {
  const p = prog(t, TIDE_IMPACT_MS, TIDE_IMPACT_MS + 480)
  if (p <= 0 || p >= 1) return
  const rx = st.reach * 1.3 * easeOut(p)
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = '#e0f2fe'
  ctx.lineCap = 'round'
  ctx.globalAlpha = (1 - p) * 0.22
  ctx.lineWidth = 80 * (1 - p) * st.unit + 2
  strokeArcs(ctx, st.cx, st.ny, rx, rx * 0.7, p * 1.4, 3, 1.6)
  ctx.globalAlpha = (1 - p) * 0.85
  ctx.lineWidth = 9 * (1 - p) * st.unit + 1
  strokeArcs(ctx, st.cx, st.ny, rx * 0.97, rx * 0.68, 0.5 + p * 1.4, 3, 1.1)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** O número rompe a água: clarão e dois pares de arcos girando em sentidos opostos. */
export function drawTitleRing(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  t: number,
  fade: number
): void {
  const p = prog(t, TITLE_RING[0], TITLE_RING[1])
  if (p <= 0 || p >= 1) return
  ctx.globalCompositeOperation = 'lighter'
  const flash = window4(
    t,
    TITLE_RING[0] - 40,
    TITLE_RING[0],
    TITLE_RING[0] + 40,
    TITLE_RING[0] + 420
  )
  drawGlow(ctx, '#bfdbfe', st.cx, st.ny, st.fontPx * 1.8, 0.6 * flash * fade)
  const e = easeOut(p)
  const rx = st.ringX * (0.55 + 1.2 * e)
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#dbeafe'
  ctx.globalAlpha = (1 - p) * 0.75 * fade
  ctx.lineWidth = (5 * (1 - p) + 1) * st.unit
  strokeArcs(ctx, st.cx, st.ny, rx, rx * 0.62, p * 2.6, 2, 1.2)
  ctx.strokeStyle = '#5eead4'
  ctx.globalAlpha = (1 - p) * 0.45 * fade
  ctx.lineWidth = 1.5 * st.unit
  strokeArcs(ctx, st.cx, st.ny, rx * 0.86, rx * 0.53, 1 - p * 3.4, 3, 0.5)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** O estilhaço: clarão no número e quatro arcos ciano abrindo e girando. */
export function drawShatterRing(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  t: number,
  fade: number
): void {
  const p = prog(t, SHATTER_RING[0], SHATTER_RING[1])
  if (p <= 0 || p >= 1) return
  ctx.globalCompositeOperation = 'lighter'
  const flash = window4(t, SHATTER_AT - 20, SHATTER_AT + 30, SHATTER_AT + 60, SHATTER_AT + 420)
  drawGlow(ctx, '#e0f2fe', st.cx, st.ny, st.fontPx * 1.5, 0.75 * flash * fade)
  const rx = st.ringX * (0.4 + 1.5 * easeOut(p))
  ctx.lineCap = 'round'
  ctx.strokeStyle = '#a5f3fc'
  ctx.globalAlpha = (1 - p) * 0.85 * fade
  ctx.lineWidth = (8 * (1 - p) + 1) * st.unit
  strokeArcs(ctx, st.cx, st.ny, rx, rx * 0.62, -p * 2.2, 4, 0.75)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** Ondinhas na água embaixo do número na calmaria: dois arcos achatados, um forte e um fraco. */
export function drawCalmRings(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  t: number,
  k: number
): void {
  const cy = st.ny + st.fontPx * 0.62
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = '#bfe0ff'
  ctx.lineCap = 'round'
  for (let i = 0; i < 2; i++) {
    const p = prog(t, CALM_RINGS_FROM + i * 320, CALM_RINGS_FROM + i * 320 + 1200)
    if (p <= 0 || p >= 1) continue
    const rx = st.ringX * (0.5 + 1.3 * easeOut(p))
    ctx.globalAlpha = (1 - p) * (i === 0 ? 0.6 : 0.3) * k
    ctx.lineWidth = ((i === 0 ? 3 : 1.4) * (1 - p) + 0.6) * st.unit
    strokeArcs(ctx, st.cx, cy, rx, rx * 0.2, 0.3 + p * (i === 0 ? 0.6 : -0.6), 2, 2.4)
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}
