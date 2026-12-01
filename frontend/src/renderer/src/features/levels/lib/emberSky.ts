import { hexA } from './sceneKit'
import { makeSprite, stamp, type Sprite } from './sceneSprite'
import { drawSoft } from './emberGlow'
import type { EmberStage } from './emberStage'
import { BOLTS, boltAt, eruptAt } from './emberTimeline'

/**
 * Céu da erupção: degradê de cinzas, banco de nuvens em camadas iluminado
 * por baixo pela lava (em paralaxe), serras ao longe com névoa quente no
 * horizonte e os raios violeta dentro da nuvem. Tudo pré-desenhado.
 */

const BOLT_SEGS = 11
const CLOUD_DARK = ['#1d1317', '#271a1e', '#140c10', '#22161b']

export interface EmberSky {
  grad: CanvasGradient
  haze: CanvasGradient
  clouds: Sprite
  ridge: Sprite
  /** Raios: BOLT_SEGS + 1 pontos (x, y) cada, em coordenadas da tela. */
  bolts: Float32Array[]
}

function puff(g: CanvasRenderingContext2D, x: number, y: number, rad: number, color: string, a: number): void {
  const grad = g.createRadialGradient(x, y, 0, x, y, rad)
  grad.addColorStop(0, hexA(color, a))
  grad.addColorStop(0.55, hexA(color, a * 0.6))
  grad.addColorStop(1, hexA(color, 0))
  g.fillStyle = grad
  g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
}

/** Nuvens em três faixas de rolos sobrepostos; as de baixo acesas por baixo, véu violeta em cima. */
function paintClouds(g: CanvasRenderingContext2D, st: EmberStage, r: () => number): void {
  const W = st.w * 1.3
  const x0 = -st.w * 0.15
  const top = st.horizon * 0.85
  const big = Math.max(st.w, st.h)
  for (let i = 0; i < 240; i++) {
    const band = i % 3
    const y = top * (0.1 + band * 0.3 + (r() - 0.5) * 0.3)
    const x = x0 + r() * W
    const rad = big * (0.05 + r() * 0.07) * (0.7 + band * 0.2)
    puff(g, x, y, rad, CLOUD_DARK[i & 3], 0.3 + r() * 0.3)
    if (band > 0 && r() < 0.3) {
      g.globalCompositeOperation = 'lighter'
      puff(g, x + (r() - 0.5) * rad * 0.6, y + rad * 0.5, rad * 1.1, band === 2 ? '#9a3412' : '#7f1d1d', 0.07 + r() * 0.07)
      g.globalCompositeOperation = 'source-over'
    }
    if (band === 0 && r() < 0.12) {
      g.globalCompositeOperation = 'lighter'
      puff(g, x, y - rad * 0.2, rad * 1.2, '#3b1d6e', 0.09)
      g.globalCompositeOperation = 'source-over'
    }
  }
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

export function makeEmberSky(st: EmberStage, r: () => number, c0: CanvasRenderingContext2D): EmberSky {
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
    clouds: makeSprite(-st.w * 0.15, 0, st.w * 1.3, st.horizon, 0.5, (g) => paintClouds(g, st, r)),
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
