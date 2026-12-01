import { prog, sparkle } from './sceneKit'
import { HOT, ORANGE, PALE } from './voidArt'
import { TILT } from './voidHole'
import type { VoidStage } from './voidStage'
import {
  DUST_FROM,
  ejectAt,
  gatherAt,
  PULL_FROM,
  QUASAR_MS,
  VOID_IMPACT_MS,
  WHITE_HOLE_MS
} from './voidTimeline'

/**
 * As estrelas soltas do marco 80 (as partículas da cena). As mesmas fazem a
 * viagem toda: são arrastadas em espiral até o horizonte, viram riscos no
 * túnel, saem cuspidas pelo buraco branco, entram em órbita e se juntam no
 * contorno do 80; o estalo do quasar as solta e elas assentam em volta do
 * número como poeira de estrelas.
 */

const COLORS = ['#ffffff', PALE, HOT, '#c7d2fe', ORANGE] as const
const TRAIL = 7
const TRAIL_MS = 16

export interface Motes {
  n: number
  /** Espiral de entrada: ângulo, raio, começo e duração. */
  a0: Float32Array
  r0: Float32Array
  start: Float32Array
  dur: Float32Array
  size: Float32Array
  color: Uint8Array
  /** Túnel: ângulo na parede e fase. */
  ta: Float32Array
  tz: Float32Array
  /** Buraco branco: ângulo e alcance da saída. */
  ea: Float32Array
  ed: Float32Array
  /** Ponto do contorno do número onde a estrela pousa (relativo ao centro). */
  tx: Float32Array
  ty: Float32Array
  /** Quanto o estalo do quasar empurra e a velocidade da órbita depois. */
  kick: Float32Array
  spin: Float32Array
}

export function makeMotes(st: VoidStage, n: number, outline: Float32Array, r: () => number): Motes {
  const f = (): Float32Array => new Float32Array(n)
  const m: Motes = {
    n,
    a0: f(),
    r0: f(),
    start: f(),
    dur: f(),
    size: f(),
    color: new Uint8Array(n),
    ta: f(),
    tz: f(),
    ea: f(),
    ed: f(),
    tx: f(),
    ty: f(),
    kick: f(),
    spin: f()
  }
  const pts = outline.length / 2
  for (let i = 0; i < n; i++) {
    m.a0[i] = r() * Math.PI * 2
    m.r0[i] = st.rs * 2.6 + r() ** 0.7 * (st.reach - st.rs * 2.6)
    m.start[i] = PULL_FROM + r() * 650
    m.dur[i] = 1100 + r() * 800
    m.size[i] = (0.8 + r() * 1.6) * st.unit
    m.color[i] = Math.floor(r() * COLORS.length)
    m.ta[i] = r() * Math.PI * 2
    m.tz[i] = r()
    m.ea[i] = r() * Math.PI * 2
    m.ed[i] = st.reach * (0.35 + r() * 0.6)
    const k = pts ? Math.floor(((i + 0.5) / n) * pts) * 2 : -1
    m.tx[i] = k >= 0 ? outline[k] : Math.cos(m.ea[i]) * st.fontPx * 0.5
    m.ty[i] = k >= 0 ? outline[k + 1] : Math.sin(m.ea[i]) * st.fontPx * 0.35
    m.kick[i] = 0.25 + r() * 0.9
    m.spin[i] = (r() < 0.5 ? -1 : 1) * (0.00025 + r() * 0.0004)
  }
  return m
}

/** Espiral até o horizonte, achatando no plano do disco. Devolve false depois de cruzar. */
function inflow(st: VoidStage, m: Motes, i: number, t: number, out: Float32Array): boolean {
  const u = prog(t, m.start[i], m.start[i] + m.dur[i]) ** 2.2
  if (u >= 1) return false
  const rad = m.r0[i] * (1 - u) ** 1.3 + st.rs * u
  const a = m.a0[i] - 3.4 * u ** 1.6
  const flat = TILT + (1 - TILT) * prog(rad, st.rs * 3.2, m.r0[i] * 0.8)
  out[0] = st.cx + Math.cos(a) * rad
  out[1] = st.ny + Math.sin(a) * rad * flat
  return true
}

/** Cuspida, órbita, pouso no contorno, estalo e poeira em volta do número. */
function rebirth(st: VoidStage, m: Motes, i: number, t: number, out: Float32Array): void {
  const e = ejectAt(t - i * 2)
  const a = m.ea[i] + 1.6 * e
  const ex = Math.cos(a) * m.ed[i] * e
  const ey = Math.sin(a) * m.ed[i] * e * 0.75
  const g = gatherAt(t)
  let x = ex + (m.tx[i] - ex) * g
  let y = ey + (m.ty[i] - ey) * g
  if (t > QUASAR_MS) {
    const lt = t - QUASAR_MS
    const push = (1 - Math.exp(-lt / 260)) * m.kick[i] * st.fontPx * 0.55
    const d = Math.hypot(x, y) || 1
    const orbit = m.spin[i] * lt
    const px = x + (x / d) * push
    const py = y + (y / d) * push
    x = px * Math.cos(orbit) - py * Math.sin(orbit)
    y = px * Math.sin(orbit) + py * Math.cos(orbit)
  }
  out[0] = st.cx + x
  out[1] = st.ny + y
}

const pt = new Float32Array(2)

function trail(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  m: Motes,
  i: number,
  t: number,
  before: boolean
): boolean {
  ctx.beginPath()
  for (let k = 0; k < TRAIL; k++) {
    const tk = t - k * TRAIL_MS
    let ok = true
    if (before) ok = inflow(st, m, i, tk, pt)
    else rebirth(st, m, i, tk, pt)
    if (!ok) return k > 1
    if (k === 0) ctx.moveTo(pt[0], pt[1])
    else ctx.lineTo(pt[0], pt[1])
  }
  return true
}

/** Antes do horizonte: estrelas sendo arrastadas (a partir do começo do puxão). */
export function drawInflow(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  m: Motes,
  t: number,
  alpha: number
): void {
  if (t >= VOID_IMPACT_MS || alpha <= 0.002) return
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  for (let i = 0; i < m.n; i++) {
    if (!inflow(st, m, i, t, pt)) continue
    ctx.globalAlpha = alpha * (0.35 + 0.65 * prog(t, m.start[i], m.start[i] + 300))
    ctx.strokeStyle = COLORS[m.color[i]]
    ctx.lineWidth = m.size[i]
    if (trail(ctx, st, m, i, t, true)) ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** Depois do buraco branco: riscos saindo, órbita, contorno e poeira. */
export function drawRebirth(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  m: Motes,
  t: number,
  alpha: number
): void {
  if (t < WHITE_HOLE_MS || alpha <= 0.002) return
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  const dust = prog(t, DUST_FROM, DUST_FROM + 300)
  for (let i = 0; i < m.n; i++) {
    ctx.globalAlpha = alpha * 0.9
    ctx.strokeStyle = COLORS[m.color[i]]
    ctx.lineWidth = m.size[i] * 1.2
    trail(ctx, st, m, i, t, false)
    ctx.stroke()
    if (dust > 0) {
      rebirth(st, m, i, t, pt)
      const tw = 0.5 + 0.5 * Math.sin(t * 0.012 + i * 2.1)
      sparkle(
        ctx,
        pt[0],
        pt[1],
        m.size[i] * (2.5 + 3 * tw),
        COLORS[m.color[i]],
        alpha * dust * tw,
        t * 0.001 + i
      )
    }
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
