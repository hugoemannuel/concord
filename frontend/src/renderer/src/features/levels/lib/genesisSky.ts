import { FIGURES, figureSlots, type Figure, type FigureSlot } from './genesisFigures'
import { flare } from './genesisFlare'
import { makeTex, type Tex } from './genesisNoise'
import type { GenesisStage } from './genesisStage'
import { figureAt, figuresDim, FLASH_MS, pulseAt, TURN_AT, turnAt } from './genesisTimeline'
import { clamp01, drawGlow, easeIn, easeOut, prog, rng, sparkle } from './sceneKit'
import { task, type Bakery } from './genesisBake'

/**
 * O céu dos marcos (marco 90): as cinco constelações gigantes acendem estrela
 * por estrela, as linhas de luz se desenham entre elas e, quando a figura
 * fecha, acende atrás uma nebulosa da cor dela. No impacto 2 as cinco pulsam
 * juntas e se viram para o centro.
 */

/** Fração do desenho em que cada estrela acende e em que a linha corre. */
const STARS_SPAN = 0.7
const LINE_SPAN = 0.3

interface Placed {
  fig: Figure
  slot: FigureSlot
  /** Nebulosa da figura (pré-desenhada). */
  neb: Tex | null
  /** Para onde a figura gira e anda na virada. */
  turn: number
  dx: number
  dy: number
  /** A estrela mais forte (de onde sai o feixe no impacto 2). */
  lead: number
}

export interface Sky {
  figs: Placed[]
}

/** Nebulosa no formato da figura: gás ao longo das linhas e nos nós. */
function makeNebula(fig: Figure, r: () => number, rad: number, bakery: Bakery): Tex | null {
  const tex = makeTex(rad * 2.8, rad * 2.8)
  if (!tex) return null
  const seed = Math.floor(r() * 1e9)
  task(bakery, 16, () => paintNebula(tex, fig, rng(seed), rad))
  return tex
}

function paintNebula(tex: Tex, fig: Figure, r: () => number, rad: number): void {
  const size = tex.w
  const g = tex.g
  const m = size / 2
  g.globalCompositeOperation = 'lighter'
  drawGlow(g, fig.deep, m, m, rad * 1.25, 0.22)
  for (const [a, b] of fig.edges) {
    const [ax, ay] = fig.stars[a]
    const [bx, by] = fig.stars[b]
    for (let k = 0; k < 22; k++) {
      const u = r()
      const jx = (r() - 0.5) * 0.3
      const jy = (r() - 0.5) * 0.3
      const x = m + (ax + (bx - ax) * u + jx) * rad
      const y = m + (ay + (by - ay) * u + jy) * rad
      drawGlow(
        g,
        r() < 0.5 ? fig.color : fig.deep,
        x,
        y,
        rad * (0.06 + r() * 0.16),
        0.06 + r() * 0.1
      )
    }
  }
  for (const [x, y] of fig.stars) drawGlow(g, '#ffffff', m + x * rad, m + y * rad, rad * 0.12, 0.25)
  g.globalCompositeOperation = 'source-over'
  g.globalAlpha = 1
}

export function makeSky(st: GenesisStage, r: () => number, bakery: Bakery): Sky {
  const slots = figureSlots(st)
  const figs = FIGURES.map((fig, i) => {
    const slot = slots[i]
    const toX = st.cx - slot.x
    const toY = st.ny - slot.y
    const d = Math.hypot(toX, toY) || 1
    return {
      fig,
      slot,
      neb: makeNebula(fig, r, slot.r, bakery),
      turn: (toX >= 0 ? 1 : -1) * 0.32,
      dx: (toX / d) * slot.r * 0.18,
      dy: (toY / d) * slot.r * 0.18,
      lead: fig.stars.reduce((best, star, j) => (star[2] > fig.stars[best][2] ? j : best), 0)
    }
  })
  return { figs }
}

function drawLines(
  ctx: CanvasRenderingContext2D,
  fig: Figure,
  rad: number,
  p: number,
  unit: number,
  a: number
): void {
  const n = fig.stars.length
  ctx.lineCap = 'round'
  for (let pass = 0; pass < 2; pass++) {
    ctx.strokeStyle = pass === 0 ? fig.color : '#f8fafc'
    ctx.lineWidth = (pass === 0 ? 4.5 : 1.3) * unit
    ctx.globalAlpha = clamp01((pass === 0 ? 0.22 : 0.75) * a)
    ctx.beginPath()
    for (const [i, j] of fig.edges) {
      const start = (Math.max(i, j) / n) * STARS_SPAN
      const k = easeOut(prog(p, start, start + LINE_SPAN))
      if (k <= 0) continue
      const [ax, ay] = fig.stars[i]
      const [bx, by] = fig.stars[j]
      ctx.moveTo(ax * rad, ay * rad)
      ctx.lineTo((ax + (bx - ax) * k) * rad, (ay + (by - ay) * k) * rad)
    }
    ctx.stroke()
  }
}

function drawStars(
  ctx: CanvasRenderingContext2D,
  fig: Figure,
  rad: number,
  p: number,
  t: number,
  unit: number,
  a: number,
  boost: number
): void {
  const n = fig.stars.length
  for (let j = 0; j < n; j++) {
    const on = prog(p, (j / n) * STARS_SPAN, (j / n) * STARS_SPAN + 0.12)
    if (on <= 0) continue
    const [x, y, mag] = fig.stars[j]
    // Ao acender a estrela dá um estouro e assenta, depois cintila.
    const pop = 1 + 0.9 * (1 - on) * on * 4
    const tw = 0.8 + 0.2 * Math.sin(t * 0.012 + j * 2.1)
    const s = (5 + 9 * mag) * unit * pop * tw * (1 + 0.8 * boost)
    drawGlow(ctx, fig.color, x * rad, y * rad, s * 2.6, 0.55 * a * on)
    drawGlow(ctx, '#ffffff', x * rad, y * rad, s * 0.9, a * on)
    sparkle(ctx, x * rad, y * rad, Math.min(s * 1.3, 15 * unit), '#ffffff', 0.85 * a * on, 0.3 * j)
    if (mag >= 0.8) flare(ctx, fig.color, x * rad, y * rad, s * 4.5, 0.7 * a * on, 0.3 * j)
  }
}

/** Uma figura no lugar dela, com a virada e o pulso do impacto 2. */
function drawFigure(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  f: Placed,
  t: number,
  i: number,
  alpha: number
): void {
  const p = figureAt(t, i)
  if (p <= 0) return
  const turn = turnAt(t)
  const pulse = pulseAt(t)
  const rad = f.slot.r * (1 + 0.16 * pulse)
  ctx.save()
  ctx.translate(f.slot.x + f.dx * turn, f.slot.y + f.dy * turn)
  ctx.rotate(f.turn * turn)
  const bloom = easeOut(prog(p, 0.75, 1))
  ctx.globalCompositeOperation = 'lighter'
  if (f.neb && bloom > 0) {
    const k = rad / f.slot.r
    const half = (f.neb.w / 2) * k
    ctx.globalAlpha = clamp01(alpha * bloom * (0.6 + 0.6 * pulse))
    ctx.drawImage(f.neb.canvas, -half, -half, half * 2, half * 2)
  }
  if (f.fig.shadow) {
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 0.9 * alpha * prog(p, 0, 0.4)
    ctx.fillStyle = '#05030c'
    ctx.beginPath()
    ctx.ellipse(0, 0, rad * 0.66, rad * 0.54, 0.3, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalCompositeOperation = 'lighter'
  }
  drawLines(ctx, f.fig, rad, p, st.unit, alpha * (1 + 1.5 * pulse))
  drawStars(ctx, f.fig, rad, p, t, st.unit, alpha, pulse)
  ctx.restore()
  ctx.globalCompositeOperation = 'source-over'
}

const BEAM_FROM = TURN_AT - 40
const BEAM_HIT = TURN_AT + 110

/** Onde está a estrela-guia da figura agora (com a virada), em `out`. */
function leadAt(f: Placed, turn: number, out: { x: number; y: number }): void {
  const [sx, sy] = f.fig.stars[f.lead]
  const a = f.turn * turn
  const c = Math.cos(a)
  const sn = Math.sin(a)
  out.x = f.slot.x + f.dx * turn + (sx * c - sy * sn) * f.slot.r
  out.y = f.slot.y + f.dy * turn + (sx * sn + sy * c) * f.slot.r
}

const lead = { x: 0, y: 0 }

/** As estrelas-guia já viradas (onde a cadeia de supernovas começa). */
export function leadPoints(sky: Sky): { x: number; y: number }[] {
  return sky.figs.map((f) => {
    const out = { x: 0, y: 0 }
    leadAt(f, 1, out)
    return out
  })
}

/** Impacto 2: cada figura dispara um feixe da estrela-guia até o centro, onde o sol vai nascer. */
export function drawBeams(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  sky: Sky,
  t: number
): void {
  const head = easeIn(prog(t, BEAM_FROM, BEAM_HIT))
  const tail = easeIn(prog(t, BEAM_FROM + 70, BEAM_HIT + 160))
  if (head <= 0 || tail >= 1) return
  const turn = turnAt(t)
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  for (const f of sky.figs) {
    leadAt(f, turn, lead)
    const hx = lead.x + (st.cx - lead.x) * head
    const hy = lead.y + (st.ny - lead.y) * head
    const tx = lead.x + (st.cx - lead.x) * tail
    const ty = lead.y + (st.ny - lead.y) * tail
    for (let pass = 0; pass < 2; pass++) {
      ctx.globalAlpha = pass === 0 ? 0.45 : 0.95
      ctx.strokeStyle = pass === 0 ? f.fig.color : '#ffffff'
      ctx.lineWidth = (pass === 0 ? 9 : 2.4) * st.unit
      ctx.beginPath()
      ctx.moveTo(tx, ty)
      ctx.lineTo(hx, hy)
      ctx.stroke()
    }
    drawGlow(ctx, f.fig.color, hx, hy, 26 * st.unit, 0.9)
  }
  const hit = prog(t, BEAM_HIT - 20, BEAM_HIT + 400)
  if (hit > 0) drawGlow(ctx, '#fff1c4', st.cx, st.ny, st.min * (0.15 + 0.4 * hit), 1 - hit)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

export function drawSky(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  sky: Sky,
  t: number,
  fade: number
): void {
  const alpha = figuresDim(t) * (1 - prog(t, FLASH_MS - 60, FLASH_MS + 260)) * fade
  if (alpha <= 0.002) return
  for (let i = 0; i < sky.figs.length; i++) drawFigure(ctx, st, sky.figs[i], t, i, alpha)
  ctx.globalAlpha = 1
}
