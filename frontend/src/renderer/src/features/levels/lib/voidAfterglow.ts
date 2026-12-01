import { prog } from './sceneKit'
import { makeSprite, type Sprite } from './sceneSprite'
import { HOT, PALE } from './voidArt'
import type { VoidStage } from './voidStage'
import { DUST_FROM, QUASAR_MS } from './voidTimeline'

/**
 * O fim do marco 80: a poeira de estrelas assentando em espiral no plano da
 * malha em volta do número (pré-desenhada: milhares de grãos, que só giram e
 * encolhem) e as lentes gravitacionais que sobram, arcos de luz esticada
 * tremulando em volta do 80.
 */

const ARCS = 11
const DUST_COLORS = ['#ffffff', '#ffffff', PALE, '#c7d2fe', HOT, '#ffd89a'] as const
/** Achatamento do plano da malha visto de cima. */
const FLAT = 0.42

export interface Afterglow {
  dust: Sprite
  /** Arcos: raio relativo, ângulo, tamanho, largura e giro. */
  rr: Float32Array
  aa: Float32Array
  ll: Float32Array
  ww: Float32Array
  sp: Float32Array
}

/** Braços de poeira: um véu desfocado ao longo de cada braço e milhares de grãos por cima. */
function paintDust(g: CanvasRenderingContext2D, R: number, r: () => number): void {
  const arm = (k: number, u: number): number => (k / 3) * Math.PI * 2 + u * 5.2
  if ('filter' in g) g.filter = `blur(${Math.max(2, R * 0.03)}px)`
  g.globalCompositeOperation = 'lighter'
  g.lineCap = 'round'
  for (let k = 0; k < 3; k++) {
    for (let i = 0; i < 24; i++) {
      const u0 = i / 24
      const u1 = u0 + 1 / 24
      g.globalAlpha = 0.22 * (1 - u0 * 0.6)
      g.strokeStyle = i % 5 === 0 ? HOT : PALE
      g.lineWidth = R * (0.05 + 0.07 * u0)
      g.beginPath()
      g.moveTo(
        Math.cos(arm(k, u0)) * R * (0.3 + 0.7 * u0),
        Math.sin(arm(k, u0)) * R * (0.3 + 0.7 * u0)
      )
      g.lineTo(
        Math.cos(arm(k, u1)) * R * (0.3 + 0.7 * u1),
        Math.sin(arm(k, u1)) * R * (0.3 + 0.7 * u1)
      )
      g.stroke()
    }
  }
  if ('filter' in g) g.filter = 'none'
  for (let i = 0; i < 4200; i++) {
    const u = r()
    const a = arm(Math.floor(r() * 3), u) + (r() - 0.5) * 0.6
    const rad = R * (0.3 + 0.7 * u) * (1 + (r() - 0.5) * 0.2)
    g.globalAlpha = (0.35 + r() * 0.65) * (1 - u * 0.4)
    g.fillStyle = DUST_COLORS[Math.floor(r() * DUST_COLORS.length)]
    const sz = 0.9 + r() ** 3 * 2.4
    g.fillRect(Math.cos(a) * rad - sz / 2, Math.sin(a) * rad - sz / 2, sz, sz)
  }
  g.globalAlpha = 1
  g.globalCompositeOperation = 'source-over'
}

export function makeAfterglow(st: VoidStage, r: () => number): Afterglow {
  const R = st.fontPx * 1.9
  const f = (): Float32Array => new Float32Array(ARCS)
  const ag: Afterglow = {
    dust: makeSprite(-R, -R, R * 2, R * 2, 0.8, (g) => paintDust(g, R, r)),
    rr: f(),
    aa: f(),
    ll: f(),
    ww: f(),
    sp: f()
  }
  for (let i = 0; i < ARCS; i++) {
    ag.rr[i] = 0.8 + r() * 0.6
    ag.aa[i] = r() * Math.PI * 2
    ag.ll[i] = 0.15 + r() * 0.35
    ag.ww[i] = (0.8 + r() * 2.2) * st.unit
    ag.sp[i] = (r() - 0.5) * 0.0005
  }
  return ag
}

/** Poeira girando no plano da malha, entrando em espiral e assentando. */
function drawDust(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  ag: Afterglow,
  t: number,
  alpha: number
): void {
  const a = alpha * prog(t, QUASAR_MS + 150, QUASAR_MS + 600)
  if (a <= 0.002 || !ag.dust.canvas) return
  const loose = (1 - prog(t, QUASAR_MS + 150, DUST_FROM + 500)) ** 2
  ctx.save()
  ctx.translate(st.cx, st.ny + st.fontPx * 0.12)
  ctx.scale(1, FLAT)
  ctx.rotate(-(t - QUASAR_MS) * 0.0004 - 2.4 * loose)
  const s = 1 + 0.6 * loose
  ctx.scale(s, s)
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = a
  ctx.drawImage(ag.dust.canvas, ag.dust.x, ag.dust.y, ag.dust.w, ag.dust.h)
  ctx.restore()
}

/** Arcos de luz esticada (lentes que sobram) em volta do número. */
function drawLensArcs(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  ag: Afterglow,
  t: number,
  alpha: number
): void {
  const a = alpha * prog(t, DUST_FROM - 200, DUST_FROM + 250)
  if (a <= 0.002) return
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  for (let i = 0; i < ARCS; i++) {
    const rx = st.fontPx * ag.rr[i]
    const start = ag.aa[i] + ag.sp[i] * (t - DUST_FROM)
    const shimmer = 0.6 + 0.4 * Math.sin(t * 0.006 + i * 1.9)
    for (const pass of [0, 1]) {
      ctx.globalAlpha = a * shimmer * (pass ? 0.85 : 0.2)
      ctx.strokeStyle = pass ? (i % 3 ? '#ffffff' : HOT) : PALE
      ctx.lineWidth = ag.ww[i] * (pass ? 1 : 4)
      ctx.beginPath()
      ctx.ellipse(st.cx, st.ny, rx, rx * 0.72, 0, start, start + ag.ll[i])
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

export function drawAfterglow(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  ag: Afterglow,
  t: number,
  alpha: number
): void {
  if (t < QUASAR_MS) return
  drawDust(ctx, st, ag, t, alpha)
  drawLensArcs(ctx, st, ag, t, alpha)
}
