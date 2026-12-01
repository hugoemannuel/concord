import { easeOut, prog, window4 } from './sceneKit'
import { stamp } from './sceneSprite'
import { CAUSTIC_TILE, type DeepArt } from './tideDeepArt'
import { drawLeviathan, EYE_U, EYE_V, type Leviathan } from './tideLeviathan'
import type { TideStage } from './tideStage'
import { CALM_FROM, EYE_AT, LEVIATHAN_FROM, TIDE_IMPACT_MS } from './tideTimeline'

/**
 * Fundo do mar do marco 40, de trás para a frente: a água funda, os raios de
 * luz da superfície, o leviatã passando atrás do número, as cáusticas, a
 * superfície ondulando (acalma na calmaria), o leito e os anéis que se abrem
 * em volta do número no fim.
 */

const RAYS = 7
const SURFACE_STEPS = 28
const RINGS = 3

export interface Deep {
  rays: { x: number; tilt: number; width: number; len: number; phase: number }[]
  /** Padrão das cáusticas (null sem contexto 2D: a cena segue sem elas). */
  caustic: CanvasPattern | null
}

export function makeDeep(
  st: TideStage,
  art: DeepArt,
  r: () => number,
  c0: CanvasRenderingContext2D
): Deep {
  const rays = Array.from({ length: RAYS }, (_, i) => ({
    x: st.w * ((i + 0.3 + r() * 0.4) / RAYS),
    tilt: -0.28 + r() * 0.14,
    width: Math.max(70, st.w * (0.06 + r() * 0.1)),
    len: st.h * (0.85 + r() * 0.4),
    phase: r() * 6
  }))
  const caustic = art.caustic.canvas ? c0.createPattern(art.caustic.canvas, 'repeat') : null
  return { rays, caustic }
}

function drawRays(
  ctx: CanvasRenderingContext2D,
  art: DeepArt,
  deep: Deep,
  t: number,
  k: number
): void {
  const calm = prog(t, CALM_FROM, CALM_FROM + 800)
  ctx.globalCompositeOperation = 'lighter'
  for (const ray of deep.rays) {
    const sway = Math.sin(t * 0.0011 + ray.phase) * 0.05
    const a = (0.2 + 0.1 * Math.sin(t * 0.004 + ray.phase * 2) + 0.12 * calm) * k
    stamp(ctx, art.ray, ray.x, -10, ray.tilt + sway, ray.width, a, ray.len / ray.width)
  }
  ctx.globalCompositeOperation = 'source-over'
}

function drawCaustics(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  deep: Deep,
  t: number,
  k: number
): void {
  if (!deep.caustic) return
  const T = CAUSTIC_TILE
  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = deep.caustic
  for (let layer = 0; layer < 2; layer++) {
    const sc = st.unit * (layer === 0 ? 1.25 : 1.9)
    const dir = layer === 0 ? 1 : -1
    ctx.save()
    ctx.scale(sc, sc)
    ctx.translate(((t * 0.018 * dir) % T) - T, ((t * 0.011) % T) - T)
    ctx.globalAlpha = (layer === 0 ? 0.14 : 0.08) * k
    ctx.fillRect(0, 0, st.w / sc + T * 2, (st.h * 0.82) / sc + T * 2)
    ctx.restore()
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** A superfície vista de baixo: linha clara ondulando, que acalma no fim. */
function drawSurface(ctx: CanvasRenderingContext2D, st: TideStage, t: number, k: number): void {
  const calm = prog(t, CALM_FROM, CALM_FROM + 900)
  const amp = (12 - 9 * calm) * st.unit
  const y0 = st.h * 0.04
  ctx.strokeStyle = '#d6ecff'
  ctx.lineCap = 'round'
  for (let line = 0; line < 2; line++) {
    ctx.beginPath()
    for (let s = 0; s <= SURFACE_STEPS; s++) {
      const x = (s / SURFACE_STEPS) * st.w
      const y =
        y0 + line * 9 * st.unit + Math.sin(x * 0.011 + t * (0.004 - line * 0.0015) + line) * amp
      if (s === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.globalAlpha = (line === 0 ? 0.55 : 0.25) * k
    ctx.lineWidth = (line === 0 ? 2.5 : 1.5) * st.unit
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

/** Anéis que se abrem em volta do número na calmaria (a gota da maré antiga, em grande). */
export function drawCalmRings(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  t: number,
  k: number
): void {
  const cy = st.ny + st.fontPx * 0.62
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = '#bfe0ff'
  for (let i = 0; i < RINGS; i++) {
    const p = prog(t, CALM_FROM + i * 260, CALM_FROM + i * 260 + 1300)
    if (p <= 0 || p >= 1) continue
    const rx = st.ringX * (0.5 + 1.3 * easeOut(p))
    ctx.globalAlpha = (1 - p) * 0.7 * k
    ctx.lineWidth = (3.5 * (1 - p) + 0.6) * st.unit
    ctx.beginPath()
    ctx.ellipse(st.cx, cy, rx, rx * 0.2, 0, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** Onde está o olho do leviatã: passa exatamente atrás do número em EYE_AT. */
export const beastEyeX = (st: TideStage, t: number): number => st.cx + ((EYE_AT - t) * st.w) / 1300

/**
 * O leviatã cruza o fundo da direita para a esquerda, enorme, e o olho dele
 * passa logo atrás do alto do número (o segundo clímax), aceso.
 */
function drawPassingBeast(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  lev: Leviathan,
  t: number,
  k: number
): void {
  if (t < LEVIATHAN_FROM) return
  const len = Math.max(st.w * 1.25, st.h)
  const x = beastEyeX(st, t) - EYE_U * len
  const y = st.ny - st.fontPx * 0.62 - EYE_V * len
  const stare = window4(t, EYE_AT - 500, EYE_AT - 120, EYE_AT + 250, EYE_AT + 700)
  const alpha = 0.92 * prog(t, LEVIATHAN_FROM, LEVIATHAN_FROM + 300) * k
  drawLeviathan(ctx, lev, x, y, len, alpha, k * (0.55 + 0.45 * stare), t)
}

export function drawDeep(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  art: DeepArt,
  deep: Deep,
  lev: Leviathan,
  t: number,
  fade: number
): void {
  // Opaco desde o primeiro quadro: aparece pelo rasgo da espuma.
  const k = t >= TIDE_IMPACT_MS ? fade : 0
  if (k <= 0) return
  stamp(ctx, art.deep, 0, 0, 0, 1, k)
  drawRays(ctx, art, deep, t, k)
  drawPassingBeast(ctx, st, lev, t, k)
  drawCaustics(ctx, st, deep, t, k)
  drawSurface(ctx, st, t, k)
  stamp(ctx, art.seabed, 0, 0, 0, 1, k)
}
