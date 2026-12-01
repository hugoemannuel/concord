import { drawGlow } from './sceneKit'
import { stamp, type Sprite } from './sceneSprite'
import type { TideStage } from './tideStage'
import { TUBE_FROM, tubeOpen } from './tideTimeline'

/**
 * A crista da onda dobra por cima da câmera (marco 40): vista de dentro do
 * tubo, a parede de água gira em volta e a boca, com a borda de espuma,
 * encolhe até fechar no impacto. Degradê e arcos montados uma vez.
 */

const ARCS = 22
const RIM_GLOWS = 12
const TUFTS = 80

export interface Tube {
  /** Parede (raio 1 = borda da boca, 3 = longe), usada com translate + scale. */
  wall: CanvasGradient
  /** Arcos da água girando: [fator do raio, ângulo, abertura, velocidade]… */
  arcs: Float32Array
  /** Tufos de espuma na borda da boca: [ângulo, tamanho]… */
  tufts: Float32Array
  clump: Sprite
}

export function makeTube(
  st: TideStage,
  r: () => number,
  c0: CanvasRenderingContext2D,
  clump: Sprite
): Tube {
  const wall = c0.createRadialGradient(0, 0, 1, 0, 0, 3)
  wall.addColorStop(0, '#a5d4ff')
  wall.addColorStop(0.06, '#3b82f6')
  wall.addColorStop(0.3, '#0c2f86')
  wall.addColorStop(1, '#010820')
  const arcs = new Float32Array(ARCS * 4)
  for (let i = 0; i < ARCS; i++) {
    arcs[i * 4] = 1.03 + r() * 0.8
    arcs[i * 4 + 1] = r() * Math.PI * 2
    arcs[i * 4 + 2] = 0.4 + r() * 0.9
    arcs[i * 4 + 3] = 0.004 + r() * 0.004
  }
  const tufts = new Float32Array(TUFTS * 2)
  for (let i = 0; i < TUFTS; i++) {
    tufts[i * 2] = (i / TUFTS) * Math.PI * 2 + r() * 0.15
    tufts[i * 2 + 1] = (12 + r() * 20) * st.unit
  }
  return { wall, arcs, tufts, clump }
}

/** Centro da boca do tubo (um pouco acima do número: a crista vem de cima). */
const mouthY = (st: TideStage): number => st.ny * 0.8

function traceMouth(ctx: CanvasRenderingContext2D, st: TideStage, rx: number, ry: number): void {
  ctx.moveTo(st.cx + rx, mouthY(st))
  ctx.ellipse(st.cx, mouthY(st), rx, ry, 0, 0, Math.PI * 2)
}

function drawSwirl(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  tube: Tube,
  rx: number,
  ry: number,
  t: number
): void {
  const lt = t - TUBE_FROM
  ctx.strokeStyle = '#bfdbfe'
  ctx.lineCap = 'round'
  for (const [width, alpha] of [
    [12, 0.2],
    [3, 0.75]
  ]) {
    ctx.beginPath()
    for (let i = 0; i < tube.arcs.length; i += 4) {
      const f = tube.arcs[i]
      const a = tube.arcs[i + 1] + lt * tube.arcs[i + 3] * (2.2 - f * 0.5)
      ctx.moveTo(st.cx + Math.cos(a) * rx * f, mouthY(st) + Math.sin(a) * ry * f)
      ctx.ellipse(st.cx, mouthY(st), rx * f, ry * f, 0, a, a + tube.arcs[i + 2])
    }
    ctx.globalAlpha = alpha
    ctx.lineWidth = width * st.unit
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

function drawRim(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  tube: Tube,
  rx: number,
  ry: number,
  open: number
): void {
  ctx.beginPath()
  traceMouth(ctx, st, rx, ry)
  ctx.strokeStyle = '#f0f7ff'
  ctx.globalAlpha = 0.3
  ctx.lineWidth = (60 + 60 * (1 - open)) * st.unit
  ctx.stroke()
  ctx.globalAlpha = 0.6
  ctx.lineWidth = (14 + 20 * (1 - open)) * st.unit
  ctx.stroke()
  // Cortina de água caindo da borda para dentro da boca.
  ctx.beginPath()
  for (let i = 0; i < tube.tufts.length; i += 6) {
    const ang = tube.tufts[i]
    const fall = (30 + 50 * (1 - open)) * st.unit
    const x = st.cx + Math.cos(ang) * rx
    const y = mouthY(st) + Math.sin(ang) * ry
    ctx.moveTo(x, y)
    ctx.lineTo(x - Math.cos(ang) * fall * 0.6, y - Math.sin(ang) * fall * 0.6 + fall * 0.5)
  }
  ctx.lineWidth = 2 * st.unit
  ctx.globalAlpha = 0.5
  ctx.stroke()
  for (let i = 0; i < tube.tufts.length; i += 2) {
    const ang = tube.tufts[i]
    const out = 1 + 0.06 * Math.sin(ang * 7 + i)
    const x = st.cx + Math.cos(ang) * rx * out
    const y = mouthY(st) + Math.sin(ang) * ry * out
    // Mais grossa em cima, onde o lábio despeja por cima da câmera.
    const pour = 1 + 0.8 * Math.max(0, -Math.sin(ang))
    stamp(ctx, tube.clump, x, y, ang * 3, tube.tufts[i + 1] * pour * (1.4 - open * 0.6), 0.9)
  }
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < RIM_GLOWS; i++) {
    const a = (i / RIM_GLOWS) * Math.PI * 2
    drawGlow(
      ctx,
      '#dbeafe',
      st.cx + Math.cos(a) * rx,
      mouthY(st) + Math.sin(a) * ry,
      60 * st.unit,
      0.3
    )
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

export function drawTube(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  tube: Tube,
  t: number
): void {
  const open = tubeOpen(t)
  if (open >= 1 || open <= 0) return
  // Proporcional à tela (em pé a boca fica alta): em 1 ela passa dos cantos.
  const rx = Math.max(1, st.w * 0.74 * open)
  const ry = Math.max(1, st.h * 0.7 * open)
  ctx.beginPath()
  ctx.rect(0, 0, st.w, st.h)
  traceMouth(ctx, st, rx, ry)
  ctx.save()
  ctx.translate(st.cx, mouthY(st))
  ctx.scale(rx, ry)
  ctx.fillStyle = tube.wall
  ctx.fill('evenodd')
  ctx.restore()
  ctx.save()
  ctx.clip('evenodd')
  drawSwirl(ctx, st, tube, rx, ry, t)
  ctx.restore()
  drawRim(ctx, st, tube, rx, ry, open)
}
