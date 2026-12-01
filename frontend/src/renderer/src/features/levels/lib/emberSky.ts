import { makeSprite, stamp, type Sprite } from './sceneSprite'
import { drawSoft } from './emberGlow'
import { clampByte, paintPixels, step, type Fbm } from './emberNoise'
import type { EmberStage } from './emberStage'
import { BOLTS, boltAt, eruptAt } from './emberTimeline'

/**
 * Céu da erupção: degradê de cinzas, banco de nuvens em camadas iluminado
 * por baixo pela lava (em paralaxe), serras ao longe com névoa quente no
 * horizonte e os raios violeta dentro da nuvem. Tudo pré-desenhado.
 */

const BOLT_SEGS = 11

export interface EmberSky {
  grad: CanvasGradient
  haze: CanvasGradient
  clouds: Sprite
  ridge: Sprite
  /** Raios: BOLT_SEGS + 1 pontos (x, y) cada, em coordenadas da tela. */
  bolts: Float32Array[]
}

/**
 * O banco de cinzas pixel a pixel (ruído): rolos piroclásticos (ruído em
 * crista) mais densos no meio do céu, com a barriga acesa pela lava (mais
 * forte perto do vulcão) e um véu violeta nas sombras de cima.
 */
function paintClouds(g: CanvasRenderingContext2D, f: Fbm): void {
  const c = g.canvas as HTMLCanvasElement | undefined
  if (!c?.width) return
  paintPixels(g, c.width, c.height, (u, v, out) => {
    const n = f(u * 2, v * 1.1, 6, 4)
    const ridge = 1 - Math.abs(2 * f(u * 3 + 0.3, v * 2 + 0.1, 4, 4) - 1)
    const d = step(0.4, 0.66, n * 0.78 + ridge * 0.34 - Math.abs(v - 0.45) * 0.35)
    const lit = v ** 1.6 * (1 - Math.min(1, Math.abs(u - 0.5) * 1.7)) * (1 - 0.55 * d) + 0.18 * v * v
    const violet = v < 0.45 ? (1 - v / 0.45) * d : 0
    out[0] = clampByte(20 + 22 * n + 210 * lit + 18 * violet)
    out[1] = clampByte(13 + 14 * n + 70 * lit + 6 * violet)
    out[2] = clampByte(17 + 16 * n + 22 * lit + 40 * violet)
    out[3] = clampByte(240 * d)
  })
}

function paintRidge(g: CanvasRenderingContext2D, st: EmberStage, r: () => number): void {
  const layers: [number, string, string][] = [
    [0.12, '#1c0b10', '#6b1d16'],
    [0.06, '#0b0406', '#9a3412']
  ]
  for (const [lift, fill, rim] of layers) {
    g.beginPath()
    g.moveTo(-10, st.horizon + 4)
    let y = st.horizon - st.h * lift * 0.5
    for (let x = -10; x <= st.w + 20; x += st.w / 48) {
      y += (r() - 0.5) * st.h * lift * 0.45
      y = Math.min(st.horizon - 2, Math.max(st.horizon - st.h * lift, y))
      g.lineTo(x, y)
    }
    g.lineTo(st.w + 20, st.horizon + 4)
    g.closePath()
    g.fillStyle = fill
    g.fill()
    g.strokeStyle = rim
    g.lineWidth = 1
    g.stroke()
  }
}

function makeBolt(st: EmberStage, r: () => number, i: number): Float32Array {
  const pts = new Float32Array((BOLT_SEGS + 1) * 2)
  let x = st.w * (0.12 + 0.76 * ((i * 0.37 + r() * 0.3) % 1))
  let y = st.craterY * (0.05 + r() * 0.15)
  const dx = (x < st.cx ? 1 : -1) * st.w * 0.02
  for (let k = 0; k <= BOLT_SEGS; k++) {
    pts[k * 2] = x
    pts[k * 2 + 1] = y
    x += dx + (r() - 0.5) * st.w * 0.05
    y += st.craterY * (0.025 + r() * 0.04)
  }
  return pts
}

export function makeEmberSky(st: EmberStage, r: () => number, c0: CanvasRenderingContext2D, f: Fbm): EmberSky {
  const grad = c0.createLinearGradient(0, 0, 0, st.horizon)
  grad.addColorStop(0, '#030106')
  grad.addColorStop(0.4, '#0d0510')
  grad.addColorStop(0.78, '#2a0a0d')
  grad.addColorStop(1, '#6b1a0c')
  const band = st.h * 0.09
  const haze = c0.createLinearGradient(0, st.horizon - band, 0, st.horizon + band * 0.6)
  haze.addColorStop(0, 'rgba(154,52,18,0)')
  haze.addColorStop(0.62, 'rgba(194,65,12,.38)')
  haze.addColorStop(1, 'rgba(154,52,18,0)')
  return {
    grad,
    haze,
    clouds: makeSprite(-st.w * 0.15, 0, st.w * 1.3, st.horizon * 0.95, 0.3, (g) => paintClouds(g, f)),
    ridge: makeSprite(0, st.horizon - st.h * 0.13, st.w, st.h * 0.13 + 6, 0.75, (g) =>
      paintRidge(g, st, r)
    ),
    bolts: BOLTS.map((_, i) => makeBolt(st, r, i))
  }
}

/** Céu, nuvens em paralaxe, raios e serras (o tremor vem do transform da cena). */
export function drawEmberSky(ctx: CanvasRenderingContext2D, st: EmberStage, sky: EmberSky, t: number, k: number): void {
  ctx.globalAlpha = k
  ctx.fillStyle = sky.grad
  ctx.fillRect(-40, -40, st.w + 80, st.horizon + 44)
  const e = eruptAt(t)
  ctx.globalCompositeOperation = 'lighter'
  drawSoft(ctx, '#c2410c', st.cx, st.craterY - st.craterY * 0.45 * e, Math.max(st.w, st.h) * (0.3 + 0.3 * e), (0.35 + 0.45 * e) * k, 0.75)
  ctx.globalCompositeOperation = 'source-over'
  stamp(ctx, sky.clouds, -t * 0.014 * st.unit, -e * st.h * 0.025, 0, 1, k)
  ctx.globalCompositeOperation = 'lighter'
  // A erupção acende a barriga das nuvens.
  drawSoft(ctx, '#ea580c', st.cx, st.craterY * 0.6, st.w * 0.45, 0.4 * e * k, 0.6)
  for (let i = 0; i < sky.bolts.length; i++) drawBolt(ctx, st, sky.bolts[i], boltAt(t, BOLTS[i]) * k)
  ctx.globalCompositeOperation = 'source-over'
  stamp(ctx, sky.ridge, 0, 0, 0, 1, k)
}

/** Névoa quente na linha do horizonte (por cima do vulcão e das serras). */
export function drawHaze(ctx: CanvasRenderingContext2D, st: EmberStage, sky: EmberSky, k: number): void {
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = k
  ctx.fillStyle = sky.haze
  ctx.fillRect(-40, st.horizon - st.h * 0.09, st.w + 80, st.h * 0.16)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

function drawBolt(ctx: CanvasRenderingContext2D, st: EmberStage, pts: Float32Array, a: number): void {
  if (a <= 0.01) return
  drawSoft(ctx, '#7c3aed', pts[8], pts[9], st.w * 0.22, 0.75 * a)
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(pts[0], pts[1])
  for (let k = 1; k <= BOLT_SEGS; k++) ctx.lineTo(pts[k * 2], pts[k * 2 + 1])
  ctx.globalAlpha = 0.5 * a
  ctx.strokeStyle = '#8b5cf6'
  ctx.lineWidth = 7 * st.unit
  ctx.stroke()
  ctx.globalAlpha = a
  ctx.strokeStyle = '#f5f3ff'
  ctx.lineWidth = 1.8 * st.unit
  ctx.stroke()
  ctx.globalAlpha = 1
}
