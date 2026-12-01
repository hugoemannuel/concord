import { easeInOut, prog } from './sceneKit'
import { makeSprite, stamp, type Sprite } from './sceneSprite'
import { drawSoft } from './emberGlow'
import { forgeLakeY } from './emberForgeArt'
import type { EmberStage } from './emberStage'
import type { EmberTex } from './emberTextures'
import { POUR, pourAt } from './emberTimeline'

/**
 * O derrame na forja: a laje do molde embaixo do número (face de cima acesa,
 * frente de pedra com rachaduras de lava) e o cadinho pendurado na corrente,
 * que entra, inclina e solta o fio de metal branco até o molde encher.
 */

const STREAM = 12

export interface Pour {
  slab: Sprite
  crucible: Sprite
}

/** A pedra do molde: rocha com veios acesos, a face de cima quente, afundando no lago. */
function paintSlab(g: CanvasRenderingContext2D, st: EmberStage, r: () => number, tex: EmberTex): void {
  const sw = st.fontPx * 1.0 + 16
  const top = st.ny + st.fontPx * 0.42
  const bottom = forgeLakeY(st) + 14
  const depth = st.fontPx * 0.1
  g.beginPath()
  g.moveTo(st.cx - sw * 0.92, top - depth)
  g.lineTo(st.cx + sw * 0.92, top - depth)
  g.lineTo(st.cx + sw, top)
  g.lineTo(st.cx + sw * 1.12, bottom)
  g.lineTo(st.cx - sw * 1.12, bottom)
  g.lineTo(st.cx - sw, top)
  g.closePath()
  g.fillStyle = g.createPattern(tex.rockTile, 'repeat') ?? '#1a0a08'
  g.fill()
  g.save()
  g.clip()
  const light = g.createLinearGradient(0, top - depth, 0, bottom)
  light.addColorStop(0, 'rgba(251,146,60,.55)')
  light.addColorStop(0.12, 'rgba(120,35,12,.35)')
  light.addColorStop(0.5, 'rgba(0,0,0,.35)')
  light.addColorStop(1, 'rgba(234,88,12,.45)')
  g.fillStyle = light
  g.fillRect(st.cx - sw * 1.2, top - depth, sw * 2.4, bottom - top + depth)
  g.lineCap = 'round'
  for (let i = 0; i < 8; i++) {
    let x = st.cx + (r() - 0.5) * sw * 1.8
    let y = top + 2
    g.beginPath()
    g.moveTo(x, y)
    for (let k = 0; k < 6; k++) {
      x += (r() - 0.5) * sw * 0.16
      y += (bottom - top) * (0.1 + r() * 0.12)
      g.lineTo(x, y)
    }
    for (let pass = 0; pass < 2; pass++) {
      g.shadowColor = '#ea580c'
      g.shadowBlur = pass === 0 ? 16 : 4
      g.strokeStyle = pass === 0 ? 'rgba(194,65,12,.4)' : 'rgba(253,186,116,.45)'
      g.lineWidth = pass === 0 ? 7 : 1
      g.stroke()
    }
  }
  g.restore()
}

/** Cadinho de ferro com o metal branco na boca e a corrente subindo. */
function paintCrucible(g: CanvasRenderingContext2D, u: number, rock: CanvasPattern | null): void {
  g.strokeStyle = '#2a1510'
  g.lineWidth = 4 * u
  g.beginPath()
  g.moveTo(-52 * u, -40 * u)
  g.lineTo(0, -120 * u)
  g.lineTo(52 * u, -40 * u)
  g.moveTo(0, -120 * u)
  g.lineTo(0, -420 * u)
  g.stroke()
  g.beginPath()
  g.moveTo(-66 * u, -40 * u)
  g.lineTo(66 * u, -40 * u)
  g.quadraticCurveTo(60 * u, 30 * u, 40 * u, 56 * u)
  g.lineTo(-40 * u, 56 * u)
  g.quadraticCurveTo(-60 * u, 30 * u, -66 * u, -40 * u)
  g.closePath()
  g.fillStyle = rock ?? '#120a09'
  g.fill()
  const body = g.createLinearGradient(-66 * u, 0, 66 * u, 0)
  body.addColorStop(0, 'rgba(234,88,12,.35)')
  body.addColorStop(0.45, 'rgba(0,0,0,.45)')
  body.addColorStop(1, 'rgba(251,146,60,.4)')
  g.fillStyle = body
  g.fill()
  g.shadowColor = '#fbbf24'
  g.shadowBlur = 16 * u
  g.fillStyle = '#fef3c7'
  g.beginPath()
  g.ellipse(0, -40 * u, 62 * u, 10 * u, 0, 0, Math.PI * 2)
  g.fill()
  g.shadowBlur = 0
}

export function makePour(st: EmberStage, r: () => number, tex: EmberTex): Pour {
  const u = st.unit
  const top = st.ny + st.fontPx * 0.3
  const half = (st.fontPx * 1.05 + 20) * 1.32
  return {
    slab: makeSprite(st.cx - half, top - st.fontPx * 0.15, half * 2, forgeLakeY(st) + 20 - top + st.fontPx * 0.15, 0.75, (g) => paintSlab(g, st, r, tex)),
    crucible: makeSprite(-80 * u, -430 * u, 160 * u, 500 * u, 1, (g) => paintCrucible(g, u, g.createPattern(tex.rockTile, 'repeat')))
  }
}

/** Onde o fio de metal bate (a superfície do metal no molde). */
export const surfaceY = (st: EmberStage, t: number): number =>
  st.ny + st.fontPx * 0.36 - pourAt(t) * st.fontPx * 0.72

/** x do fio na altura relativa `v` (0 na boca do cadinho, 1 na superfície). */
const streamX = (lipX: number, cx: number, v: number, t: number, u: number): number =>
  lipX + (cx - lipX) * v * v + Math.sin(v * 9 - t * 0.04) * 2 * u

function stream(ctx: CanvasRenderingContext2D, st: EmberStage, lipX: number, top: number, bottom: number, t: number, k: number): void {
  const u = st.unit
  const wid = 9 * u
  ctx.globalCompositeOperation = 'lighter'
  ctx.beginPath()
  for (let i = 0; i <= STREAM; i++) {
    const v = i / STREAM
    ctx.lineTo(streamX(lipX, st.cx, v, t, u) - wid * (1 - 0.4 * v), top + (bottom - top) * v)
  }
  for (let i = STREAM; i >= 0; i--) {
    const v = i / STREAM
    ctx.lineTo(streamX(lipX, st.cx, v, t, u) + wid * (1 - 0.4 * v), top + (bottom - top) * v)
  }
  ctx.closePath()
  ctx.fillStyle = '#fb923c'
  ctx.globalAlpha = 0.6 * k
  ctx.fill()
  ctx.beginPath()
  for (let i = 0; i <= STREAM; i++) {
    const v = i / STREAM
    ctx.lineTo(streamX(lipX, st.cx, v, t, u), top + (bottom - top) * v)
  }
  ctx.strokeStyle = '#ffffff'
  ctx.globalAlpha = 0.95 * k
  ctx.lineWidth = wid * 0.8
  ctx.stroke()
  drawSoft(ctx, '#fff7d6', st.cx, bottom, 60 * u, k, 0.6)
  drawSoft(ctx, '#fbbf24', st.cx, bottom, 170 * u, 0.7 * k, 0.6)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** O cadinho entra, inclina e derrama o fio branco até o molde encher. */
export function drawPour(ctx: CanvasRenderingContext2D, st: EmberStage, p: Pour, t: number, k: number): void {
  stamp(ctx, p.slab, 0, 0, 0, 1, k)
  const inn = easeInOut(prog(t, POUR[0] - 200, POUR[0] + 60))
  const out = easeInOut(prog(t, POUR[1] + 80, POUR[1] + 480))
  if (inn <= 0 || out >= 1) return
  const u = st.unit
  const cx = st.cx + st.fontPx * 0.4 + 40 * u
  const cy = Math.max(70 * u, st.ny - st.fontPx * 1.0) - (1 - inn) * st.h * 0.5 - out * st.h * 0.5
  const tilt = -0.95 * inn * (1 - out)
  stamp(ctx, p.crucible, cx, cy, tilt, 1, k)
  const lipX = cx - Math.cos(tilt) * 64 * u + Math.sin(tilt) * 40 * u
  const lipY = cy + Math.sin(tilt) * 64 * u - 40 * u * Math.cos(tilt)
  const bottom = surfaceY(st, t)
  const top = lipY + prog(t, POUR[1] - 40, POUR[1] + 200) * (bottom - lipY)
  if (t >= POUR[0] && bottom - top > 2) stream(ctx, st, lipX, top, bottom, t, k)
}
