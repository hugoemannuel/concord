import { easeIn, easeOut, prog, window4 } from './sceneKit'
import { stamp } from './sceneSprite'
import type { TideArt } from './tideArt'
import type { TideStage } from './tideStage'
import { CLEAR_TO, CRASH_FROM, CRASH_FULL, TIDE_IMPACT_MS } from './tideTimeline'

/**
 * A quebra do marco 40: a parede de espuma cai sobre a tela, o clarão do
 * impacto, os respingos que explodem do centro e as gotas que ficam
 * escorrendo na "lente" enquanto a câmera está debaixo d'água.
 */

const SPLASH_MS = 760
const LENS_FROM = 1560
const LENS_TO = 3300

export interface Splash {
  cos: Float32Array
  sin: Float32Array
  v: Float32Array
  size: Float32Array
}

export interface LensDrop {
  x: number
  y0: number
  size: number
  at: number
  speed: number
}

export function makeSplash(n: number, r: () => number): Splash {
  const sp = {
    cos: new Float32Array(n),
    sin: new Float32Array(n),
    v: new Float32Array(n),
    size: new Float32Array(n)
  }
  for (let i = 0; i < n; i++) {
    const a = (i / Math.max(1, n)) * Math.PI * 2 + r() * 0.5
    sp.cos[i] = Math.cos(a)
    sp.sin[i] = Math.sin(a)
    sp.v[i] = 0.35 + r() * 0.75
    sp.size[i] = 4 + r() * 4
  }
  return sp
}

export function makeLens(st: TideStage, n: number, r: () => number): LensDrop[] {
  return Array.from({ length: n }, (_, i) => {
    const left = i % 2 === 0
    const edge = r() * st.w * 0.26
    return {
      x: left ? edge + 12 : st.w - edge - 12,
      y0: st.h * (0.05 + r() * 0.55),
      size: (7 + r() * 9) * st.unit,
      at: LENS_FROM + r() * 380,
      speed: 0.02 + r() * 0.05
    }
  })
}

/** A espuma desce e cobre tudo; depois se desfaz passando pela câmera. */
export function drawFoam(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  art: TideArt,
  t: number
): void {
  if (t < CRASH_FROM || t >= CLEAR_TO) return
  if (t < CRASH_FULL) {
    // A sombra da água caindo escurece tudo antes da espuma chegar.
    ctx.globalAlpha = 0.55 * prog(t, CRASH_FROM, CRASH_FULL)
    ctx.fillStyle = '#01061a'
    ctx.fillRect(0, 0, st.w, st.h)
    ctx.globalAlpha = 1
    const y = -art.foamH * (1 - easeIn(prog(t, CRASH_FROM, CRASH_FULL)))
    stamp(ctx, art.foam, 0, y, 0, 1, 1)
    return
  }
  // A espuma rasga do centro para fora: o número sai pelo buraco.
  const p = prog(t, CRASH_FULL, CLEAR_TO)
  const hole = st.reach * 1.15 * easeOut(p)
  const zoom = 1 + 0.3 * easeOut(p)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, st.w, st.h)
  traceHole(ctx, st, hole, t)
  ctx.clip('evenodd')
  ctx.translate(st.cx, st.ny)
  ctx.scale(zoom, zoom)
  ctx.translate(-st.cx, -st.ny)
  stamp(ctx, art.foam, 0, 0, 0, 1, 1 - p * 0.5)
  ctx.restore()
  // Borda branca do rasgo.
  ctx.beginPath()
  traceHole(ctx, st, hole, t)
  ctx.strokeStyle = '#f2f8ff'
  ctx.lineJoin = 'round'
  ctx.globalAlpha = 0.35 * (1 - p)
  ctx.lineWidth = 34 * st.unit
  ctx.stroke()
  ctx.globalAlpha = 0.9 * (1 - p)
  ctx.lineWidth = 6 * st.unit
  ctx.stroke()
  ctx.globalAlpha = 1
}

const HOLE_POINTS = 40

/** Contorno ondulado do rasgo na espuma, em volta do número. */
function traceHole(ctx: CanvasRenderingContext2D, st: TideStage, radius: number, t: number): void {
  let px = 0
  let py = 0
  for (let i = 0; i <= HOLE_POINTS; i++) {
    const a = (i / HOLE_POINTS) * Math.PI * 2
    const wob = 1 + 0.09 * Math.sin(a * 5 + t * 0.01) + 0.05 * Math.sin(a * 11 - t * 0.017)
    const x = st.cx + Math.cos(a) * radius * wob
    const y = st.ny + Math.sin(a) * radius * wob * 0.82
    if (i === 0) ctx.moveTo(x, y)
    else ctx.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2)
    px = x
    py = y
  }
  ctx.closePath()
}

/** Clarão branco do impacto (por cima de tudo). */
export function drawImpactFlash(ctx: CanvasRenderingContext2D, st: TideStage, t: number): void {
  const a = window4(
    t,
    TIDE_IMPACT_MS - 30,
    TIDE_IMPACT_MS + 10,
    TIDE_IMPACT_MS + 60,
    TIDE_IMPACT_MS + 420
  )
  if (a <= 0) return
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = 0.32 * a
  ctx.fillStyle = '#93c5fd'
  ctx.fillRect(0, 0, st.w, st.h)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/**
 * Respingos: gotas que voam do centro contra a câmera (crescem enquanto
 * chegam), esticadas no sentido do voo.
 */
export function drawSplash(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  art: TideArt,
  sp: Splash,
  t: number,
  fade: number
): void {
  const lt = t - TIDE_IMPACT_MS - 20
  if (lt <= 0 || lt >= SPLASH_MS || sp.v.length === 0) return
  const d = 1 - Math.exp(-lt / 300)
  const a = (1 - prog(lt, SPLASH_MS * 0.55, SPLASH_MS)) * fade
  for (let i = 0; i < sp.v.length; i++) {
    const r = st.reach * sp.v[i] * (0.06 + d)
    const size = sp.size[i] * st.unit * (1 + 3 * d)
    // Esticada no sentido do voo (borrão de movimento), mais redonda ao frear.
    const stretch = 1 + 1.2 * (1 - d)
    const angle = Math.atan2(sp.sin[i], sp.cos[i])
    stamp(
      ctx,
      art.drop,
      st.cx + sp.cos[i] * r,
      st.ny + sp.sin[i] * r,
      angle,
      size * stretch,
      a,
      1 / stretch
    )
  }
  ctx.globalAlpha = 1
}

/** Gotas na lente: aparecem depois da quebra e escorrem devagar, com rastro. */
export function drawLens(
  ctx: CanvasRenderingContext2D,
  art: TideArt,
  drops: LensDrop[],
  t: number,
  fade: number
): void {
  const out = 1 - prog(t, LENS_TO - 500, LENS_TO)
  if (out <= 0) return
  ctx.strokeStyle = '#bcd9ff'
  ctx.lineCap = 'round'
  for (const d of drops) {
    const lt = t - d.at
    if (lt <= 0) continue
    const y = d.y0 + (lt * d.speed + 0.00005 * lt * lt) * (d.size / 10)
    const a = prog(lt, 0, 90) * out * fade
    ctx.globalAlpha = 0.25 * a
    ctx.lineWidth = d.size * 0.45
    ctx.beginPath()
    ctx.moveTo(d.x, Math.max(d.y0, y - d.size * 5))
    ctx.lineTo(d.x, y)
    ctx.stroke()
    stamp(ctx, art.drop, d.x, y, 0, d.size, a, 1.15)
  }
  ctx.globalAlpha = 1
}
