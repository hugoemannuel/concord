import { TONES, type WorldTone } from './apexPalette'
import { drawPiece, glowAt, makePiece, type Piece } from './apexPaint'
import { drawShell } from './apexShell'
import type { ApexStage } from './apexStage'
import { flashOf, OPEN_FROM, SEAL_AT, sealAt, WORLD_FROM } from './apexTimeline'
import { easeIn, easeOutBack, prog, starPath } from './sceneKit'

/**
 * O chamado (0–900 ms): nove selos acendem um a um num anel em volta do
 * centro, um por marco, na cor dele e com o emblema dele (moeda, onda, folha,
 * gota, cristal, chama, diamante, anel, estrela); cada pulso é maior. No fim
 * o anel gira e se fecha no centro, abrindo o primeiro portal.
 */

/** Emblemas dos selos, raio 1 (caminho só; quem chama preenche). */
const EMBLEMS: ((g: CanvasRenderingContext2D) => void)[] = [
  (g) => starPath(g, 0, 0, 0.6, -Math.PI / 2),
  (g) => {
    g.moveTo(-0.62, 0.2)
    g.quadraticCurveTo(-0.3, -0.55, 0.05, -0.05)
    g.quadraticCurveTo(0.35, 0.35, 0.62, -0.25)
    g.lineTo(0.62, 0.05)
    g.quadraticCurveTo(0.35, 0.6, 0.02, 0.18)
    g.quadraticCurveTo(-0.28, -0.2, -0.62, 0.45)
    g.closePath()
  },
  (g) => {
    g.moveTo(0, -0.65)
    g.quadraticCurveTo(0.62, -0.1, 0, 0.65)
    g.quadraticCurveTo(-0.62, -0.1, 0, -0.65)
  },
  (g) => {
    g.moveTo(0, -0.66)
    g.quadraticCurveTo(0.55, 0.05, 0.42, 0.32)
    g.arc(0, 0.28, 0.42, 0, Math.PI)
    g.quadraticCurveTo(-0.55, 0.05, 0, -0.66)
  },
  (g) => {
    g.moveTo(0, -0.66)
    g.lineTo(0.36, -0.3)
    g.lineTo(0.3, 0.5)
    g.lineTo(0, 0.66)
    g.lineTo(-0.3, 0.5)
    g.lineTo(-0.36, -0.3)
    g.closePath()
  },
  (g) => {
    g.moveTo(0, -0.68)
    g.bezierCurveTo(0.5, -0.2, 0.55, 0.3, 0.2, 0.62)
    g.quadraticCurveTo(0.22, 0.2, 0, 0.05)
    g.quadraticCurveTo(-0.22, 0.25, -0.2, 0.62)
    g.bezierCurveTo(-0.55, 0.3, -0.5, -0.2, 0, -0.68)
  },
  (g) => {
    g.moveTo(-0.6, -0.18)
    g.lineTo(-0.3, -0.5)
    g.lineTo(0.3, -0.5)
    g.lineTo(0.6, -0.18)
    g.lineTo(0, 0.62)
    g.closePath()
  },
  (g) => {
    g.arc(0, 0, 0.58, 0, Math.PI * 2)
    g.moveTo(0.3, 0)
    g.arc(0, 0, 0.3, 0, Math.PI * 2, true)
  },
  (g) => {
    g.moveTo(0, -0.7)
    g.quadraticCurveTo(0.08, -0.08, 0.7, 0)
    g.quadraticCurveTo(0.08, 0.08, 0, 0.7)
    g.quadraticCurveTo(-0.08, 0.08, -0.7, 0)
    g.quadraticCurveTo(-0.08, -0.08, 0, -0.7)
  }
]

function paintSeal(g: CanvasRenderingContext2D, tone: WorldTone, i: number, res: number): void {
  const rim = g.createLinearGradient(-1, -1, 1, 1)
  rim.addColorStop(0, tone.light)
  rim.addColorStop(0.45, tone.color)
  rim.addColorStop(1, tone.deep)
  g.fillStyle = rim
  g.beginPath()
  g.arc(0, 0, 0.98, 0, Math.PI * 2)
  g.fill()
  const core = g.createRadialGradient(-0.2, -0.25, 0, 0, 0, 0.86)
  core.addColorStop(0, tone.color)
  core.addColorStop(0.55, tone.deep)
  core.addColorStop(1, '#05030a')
  g.fillStyle = core
  g.beginPath()
  g.arc(0, 0, 0.84, 0, Math.PI * 2)
  g.fill()
  g.shadowColor = tone.color
  g.shadowBlur = 0.25 * res
  g.fillStyle = tone.light
  g.beginPath()
  EMBLEMS[i](g)
  g.fill('evenodd')
  g.shadowBlur = 0
  g.strokeStyle = 'rgba(255,255,255,.6)'
  g.lineWidth = 0.05
  g.beginPath()
  g.arc(0, 0, 0.91, Math.PI * 1.05, Math.PI * 1.7)
  g.stroke()
}

/** Os nove selos, pintados na montagem (são pequenos e aparecem logo). */
export function makeSeals(): Piece[] {
  return TONES.map((tone, i) => {
    const p = makePiece(2, 2, 128)
    if (p.tex) {
      const g = p.tex.g
      g.setTransform(p.res, 0, 0, p.res, p.tex.w / 2, p.tex.h / 2)
      paintSeal(g, tone, i, p.res)
      g.setTransform(1, 0, 0, 1, 0, 0)
    }
    return p
  })
}

const pt = { x: 0, y: 0 }

/** O anel de luz sendo traçado de selo em selo (dois traços: halo e fio). */
function ring(ctx: CanvasRenderingContext2D, st: ApexStage, t: number, close: number): void {
  let lit = 0
  for (let i = 0; i < SEAL_AT.length; i++) lit += sealAt(t, i)
  if (lit <= 0) return
  const rad = st.min * 0.3 * (1 - close)
  const a0 = -Math.PI / 2 + close * 2.2
  const span = ((lit - 1) / SEAL_AT.length) * Math.PI * 2
  if (span <= 0 || rad < 2) return
  ctx.strokeStyle = '#ffd66b'
  for (const [width, alpha] of [[7, 0.18], [1.6, 0.85]]) {
    ctx.lineWidth = width * st.unit
    ctx.globalAlpha = alpha * (1 - close)
    ctx.beginPath()
    ctx.arc(st.cx, st.cy, rad, a0, a0 + span)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

/** O chamado: véu escuro, pulsos no centro e os selos acendendo e se fechando. */
export function drawSeals(
  ctx: CanvasRenderingContext2D,
  st: ApexStage,
  seals: Piece[],
  rims: Piece[],
  glows: Piece[],
  white: Piece,
  t: number
): void {
  if (t >= WORLD_FROM + 60) return
  const close = easeIn(prog(t, OPEN_FROM - 40, WORLD_FROM))
  const size = st.min * 0.07 * (1 - 0.6 * close)
  ctx.globalCompositeOperation = 'lighter'
  glowAt(ctx, white, st.cx, st.cy, st.min * 0.16, prog(t, SEAL_AT[0], OPEN_FROM) * 0.3)
  ring(ctx, st, t, close)
  for (let i = 0; i < seals.length; i++) {
    const lit = flashOf(t, SEAL_AT[i], 260)
    glowAt(ctx, white, st.cx, st.cy, st.min * (0.1 + 0.03 * i) * (1 + 0.4 * lit), lit * (0.12 + 0.035 * i))
  }
  for (let i = 0; i < seals.length; i++) {
    const on = sealAt(t, i)
    if (on <= 0) continue
    const a = -Math.PI / 2 + (i / seals.length) * Math.PI * 2 + close * 2.2
    pt.x = st.cx + Math.cos(a) * st.min * 0.3 * (1 - close)
    pt.y = st.cy + Math.sin(a) * st.min * 0.3 * (1 - close)
    const pulse = prog(t, SEAL_AT[i], SEAL_AT[i] + 520)
    ctx.globalCompositeOperation = 'lighter'
    drawShell(ctx, rims[i], pt.x, pt.y, size * (1.1 + 3.2 * pulse), i, (1 - pulse) * 0.9)
    glowAt(ctx, glows[i], pt.x, pt.y, size * 2.4, on * 0.5 * (1 - close * 0.5))
    ctx.globalCompositeOperation = 'source-over'
    ctx.save()
    ctx.translate(pt.x, pt.y)
    ctx.globalAlpha = Math.min(1, on * 1.5) * (1 - close)
    drawPiece(ctx, seals[i], size * (0.3 + 0.7 * easeOutBack(on)))
    ctx.restore()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
