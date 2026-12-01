import { easeOut, prog } from './sceneKit'
import { drawSoft } from './emberGlow'
import { makeSprite, stamp, type Sprite } from './sceneSprite'
import type { DragonArt } from './emberDragonArt'
import type { EmberStage } from './emberStage'
import { COIL, coilAt, flashAt, NOVA_AT, phoenixAt } from './emberTimeline'

/**
 * Impacto 2: o dragão volta, se enrosca em volta do número apertando e
 * acendendo até ficar incandescente, e detona numa nova em forma de fênix de
 * asas abertas (penas de fogo somadas, pontas violeta), com a onda de fogo
 * em arcos incompletos.
 */

const COIL_PTS = 44
const ARCS: [number, number, number, number][] = [
  // início (rad), abertura, velocidade, deslocamento do centro (fração da fonte)
  [-2.7, 1.5, 1, 0],
  [-0.6, 1.2, 0.86, 0.08],
  [0.9, 1.7, 0.74, -0.06],
  [2.4, 1.0, 0.95, 0.04],
  [-1.6, 0.8, 0.62, -0.1]
]
const ARC_LAYERS: [number, string, number][] = [
  [26, '#b91c1c', 0.45],
  [10, '#fb923c', 0.9],
  [3, '#fef3c7', 1]
]

export interface Phoenix {
  bird: Sprite
  /** Tamanho de referência do pássaro (unidades da peça). */
  size: number
}

/** Uma pena de fogo: fita curva afinando da base à ponta, em camadas somadas. */
function feather(g: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, bend: number, w: number): void {
  const mx = (x0 + x1) / 2 + (y1 - y0) * bend
  const my = (y0 + y1) / 2 - (x1 - x0) * bend
  const layers: [number, string][] = [
    [1, 'rgba(220,38,38,.5)'],
    [0.6, 'rgba(251,146,60,.75)'],
    [0.3, 'rgba(253,230,138,.9)'],
    [0.1, 'rgba(255,255,255,.95)']
  ]
  for (const [k, color] of layers) {
    g.beginPath()
    g.moveTo(x0 - w * k, y0)
    g.quadraticCurveTo(mx, my, x1, y1)
    g.quadraticCurveTo(mx, my, x0 + w * k, y0)
    g.closePath()
    g.fillStyle = color
    g.fill()
  }
}

const WING_N = 20

/** Base e ponta da pena `i` de uma asa (`s` ±1), em [bx, by, tx, ty]. */
function featherAt(s: number, i: number, len: number, out: number[]): void {
  const u = i / WING_N
  const bx = s * (24 + 300 * u)
  const by = -30 - 200 * u + 110 * u * u
  const ang = Math.PI / 2 - s * (0.15 + 1.25 * u ** 1.3)
  out[0] = bx
  out[1] = by
  out[2] = bx + Math.cos(ang) * len
  out[3] = by + Math.sin(ang) * len
}

/** Uma asa aberta (`s` ±1): o braço sobe em arco e as penas pendem dele, abrindo na ponta. */
function birdWing(g: CanvasRenderingContext2D, s: number, r: () => number): void {
  const lens: number[] = []
  for (let i = 0; i <= WING_N; i++) lens.push(80 + 150 * (i / WING_N) ** 1.1 + r() * 24)
  const p = [0, 0, 0, 0]
  // A membrana de luz entre o braço e as pontas das penas (dá corpo à asa).
  g.beginPath()
  for (let i = 0; i <= WING_N; i++) {
    featherAt(s, i, lens[i], p)
    g.lineTo(p[0], p[1])
  }
  for (let i = WING_N; i >= 0; i--) {
    featherAt(s, i, lens[i] * 0.8, p)
    g.lineTo(p[2], p[3])
  }
  g.closePath()
  const grad = g.createRadialGradient(s * 140, -40, 10, s * 140, -40, 380)
  grad.addColorStop(0, 'rgba(253,186,116,.55)')
  grad.addColorStop(0.5, 'rgba(234,88,12,.35)')
  grad.addColorStop(1, 'rgba(139,92,246,.2)')
  g.fillStyle = grad
  g.fill()
  for (let i = WING_N; i >= 0; i--) {
    const u = i / WING_N
    featherAt(s, i, lens[i], p)
    feather(g, p[0], p[1], p[2], p[3], s * 0.12, 30 - 10 * u)
  }
  // O braço da asa, a pena mais quente.
  feather(g, s * 10, -20, s * 324, -120, -s * 0.12, 26)
}

function paintBird(g: CanvasRenderingContext2D, r: () => number): void {
  g.globalCompositeOperation = 'lighter'
  for (const s of [1, -1]) {
    birdWing(g, s, r)
    // Cauda: chamas longas descendo e enrolando para fora.
    for (let i = 0; i < 3; i++) feather(g, s * 8, 40, s * (26 + i * 46), 250 + i * 40, -s * (0.2 + i * 0.08), 22)
  }
  feather(g, 0, 80, 0, -80, 0, 46)
  // Cabeça erguida, bico e crista.
  feather(g, 0, -50, 8, -128, 0.1, 18)
  feather(g, 8, -124, 40, -112, 0.2, 6)
  for (let i = 0; i < 3; i++) feather(g, 4, -118, -30 - i * 18, -180 + i * 20, -0.25, 6)
  g.globalCompositeOperation = 'source-over'
}

export function makePhoenix(w: number, r: () => number): Phoenix {
  const res = Math.min(1, Math.max(0.5, w / 1120))
  return { bird: makeSprite(-560, -360, 1120, 760, res, (g) => paintBird(g, r)), size: 1120 }
}

/** Raio e altura da espiral em volta do número; `front` = metade da frente. */
function coilPath(ctx: CanvasRenderingContext2D, st: EmberStage, c: number, j0: number, j1: number, out: { x: number; y: number }): void {
  const big = 1 + 3.2 * (1 - c) ** 2
  const head = -Math.PI / 2 + c * Math.PI * 2.6
  for (let j = j0; j <= j1; j++) {
    const th = head - j * 0.2
    const rx = st.fontPx * (1.05 + 0.25 * Math.sin(j * 0.3)) * big
    const ry = rx * 0.42
    const x = st.cx + Math.cos(th) * rx
    const y = st.ny + Math.sin(th) * ry - (j / COIL_PTS - 0.5) * st.fontPx * 0.5
    if (j === j0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
    if (j === 0) {
      out.x = x
      out.y = y
    }
  }
}

const headAt = { x: 0, y: 0 }

/**
 * O corpo enroscado: metade de trás antes do número, a da frente depois
 * (`front`). O corpo escurece em volta e acende por dentro quando aperta.
 */
export function drawCoil(ctx: CanvasRenderingContext2D, st: EmberStage, art: DragonArt, t: number, front: boolean): void {
  if (t < COIL[0] || t >= NOVA_AT) return
  const c = coilAt(t)
  const u = st.unit
  const head = -Math.PI / 2 + c * Math.PI * 2.6
  ctx.lineCap = 'butt'
  ctx.lineJoin = 'round'
  // Desenha em trechos de 4 vértebras: só os da frente (sen > 0) ou os de trás.
  for (let j = 0; j < COIL_PTS; j += 4) {
    const isFront = Math.sin(head - (j + 2) * 0.2) > 0
    if (isFront !== front) continue
    const taper = 1 - j / COIL_PTS
    ctx.beginPath()
    coilPath(ctx, st, c, j, Math.min(COIL_PTS, j + 4), headAt)
    ctx.globalAlpha = 1
    ctx.strokeStyle = '#8a1f12'
    ctx.lineWidth = (8 + 40 * taper) * u
    ctx.stroke()
    ctx.strokeStyle = '#120405'
    ctx.lineWidth = (5 + 36 * taper) * u
    ctx.stroke()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = '#ea580c'
    ctx.globalAlpha = 0.35 + 0.4 * c
    ctx.lineWidth = (3 + 26 * taper * c * c) * u
    ctx.stroke()
    ctx.strokeStyle = c > 0.65 ? '#fef3c7' : '#fb923c'
    ctx.globalAlpha = 0.6 + 0.4 * c
    ctx.lineWidth = (1.5 + 6 * taper) * u
    ctx.stroke()
    ctx.globalCompositeOperation = 'source-over'
  }
  if (!front) return
  ctx.beginPath()
  coilPath(ctx, st, c, 0, 1, headAt)
  const ang = head + Math.PI / 2
  stamp(ctx, art.head, headAt.x, headAt.y, Math.atan2(Math.cos(ang) * 0.42, -Math.sin(ang)), u * 1.5, 1)
  ctx.globalCompositeOperation = 'lighter'
  drawSoft(ctx, '#fbbf24', st.cx, st.ny, st.fontPx * 2.2, 0.7 * prog(t, NOVA_AT - 300, NOVA_AT), 0.7)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** A nova: clarão, a fênix abrindo as asas e os arcos de fogo correndo para fora. */
export function drawNova(ctx: CanvasRenderingContext2D, st: EmberStage, ph: Phoenix, t: number, fade: number): void {
  if (t < NOVA_AT) return
  const lt = t - NOVA_AT
  ctx.globalCompositeOperation = 'lighter'
  const a = phoenixAt(t) * fade
  if (a > 0.002) {
    const s = (Math.min(st.w * 1.05, st.h * 1.6) / ph.size) * (0.75 + 0.4 * easeOut(prog(lt, 0, 800)))
    stamp(ctx, ph.bird, st.cx, st.ny - st.fontPx * 0.15 - lt * 0.04 * st.unit, 0, s, a)
    drawSoft(ctx, '#818cf8', st.cx, st.ny, st.fontPx * 1.1, a * 0.6)
  }
  drawArcs(ctx, st, lt, fade)
  const f = flashAt(t, NOVA_AT, 300)
  if (f > 0) drawSoft(ctx, '#fff7d6', st.cx, st.ny, st.reach * 1.6, f * fade)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

function drawArcs(ctx: CanvasRenderingContext2D, st: EmberStage, lt: number, fade: number): void {
  ctx.lineCap = 'round'
  for (let i = 0; i < ARCS.length; i++) {
    const [from, span, speed, off] = ARCS[i]
    const p = prog(lt * speed, 0, 760)
    if (p <= 0 || p >= 1) continue
    const R = st.fontPx * 0.5 + easeOut(p) * st.reach * 1.05
    const a = (1 - p) * fade
    const x = st.cx + off * st.fontPx
    const y = st.ny + off * st.fontPx * 0.5
    for (let L = 0; L < ARC_LAYERS.length; L++) {
      const [w, color, alpha] = ARC_LAYERS[L]
      ctx.beginPath()
      ctx.ellipse(x, y, R, R * 0.82, 0, from + p * 0.3, from + span * (1 - 0.3 * p))
      ctx.strokeStyle = color
      ctx.globalAlpha = alpha * a
      ctx.lineWidth = w * st.unit * (1 - 0.6 * p)
      ctx.stroke()
    }
  }
}
