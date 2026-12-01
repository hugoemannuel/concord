import type { ApexBakery } from './apexBake'
import { spectrumStops, TONES } from './apexPalette'
import { drawPiece, glowAt, makePiece, paintLater, type Piece } from './apexPaint'
import { drawShell } from './apexShell'
import type { ApexStage } from './apexStage'
import { CORONATION_MS, CROWN_FROM, CROWN_LAND_MS, crownAt, fadeAt, flashOf } from './apexTimeline'
import { easeOut, prog } from './sceneKit'

/**
 * A coroa colossal forjada de luz: aro curvo com as nove gemas dos marcos,
 * cinco pontas (a do meio mais alta) com pérolas, metal dourado com reflexo
 * de arco-íris. Nasce da supernova como luz branca, desce grande do alto e
 * crava em cima da palavra (impacto 3), virando ouro.
 */

/** Medidas da coroa na peça (unidades: a largura é 2, centro em 0,0). */
const POINTS = [
  [-0.92, -0.42],
  [-0.46, -0.72],
  [0, -1.0],
  [0.46, -0.72],
  [0.92, -0.42]
]
const BAND_TOP = 0.08
const BAND_BOTTOM = 0.36

function outline(g: CanvasRenderingContext2D): void {
  g.beginPath()
  g.moveTo(-1, BAND_BOTTOM)
  g.lineTo(-0.98, BAND_TOP)
  g.lineTo(POINTS[0][0], POINTS[0][1])
  for (let i = 1; i < POINTS.length; i++) {
    const ax = POINTS[i - 1][0]
    const [bx, by] = POINTS[i]
    // Vale entre as pontas, curvo (não um zigue-zague reto).
    g.quadraticCurveTo((ax + bx) / 2, -0.05, (ax + bx) / 2, 0.0)
    g.quadraticCurveTo((ax + bx) / 2, -0.05, bx, by)
  }
  g.lineTo(0.98, BAND_TOP)
  g.lineTo(1, BAND_BOTTOM)
  g.quadraticCurveTo(0, BAND_BOTTOM + 0.14, -1, BAND_BOTTOM)
  g.closePath()
}

function gem(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, light: string): void {
  g.fillStyle = '#5a3a06'
  g.beginPath()
  g.arc(x, y + r * 0.12, r * 1.32, 0, Math.PI * 2)
  g.fill()
  g.strokeStyle = '#ffe9a6'
  g.lineWidth = r * 0.28
  g.beginPath()
  g.arc(x, y, r * 1.18, Math.PI * 0.9, Math.PI * 2.1)
  g.stroke()
  const grad = g.createRadialGradient(x - r * 0.35, y - r * 0.35, 0, x, y, r)
  grad.addColorStop(0, '#ffffff')
  grad.addColorStop(0.3, light)
  grad.addColorStop(0.75, color)
  grad.addColorStop(1, '#1a0b2e')
  g.fillStyle = grad
  g.beginPath()
  g.arc(x, y, r, 0, Math.PI * 2)
  g.fill()
}

/** O forro de veludo por dentro da coroa (dá o volume de trás). */
function cap(g: CanvasRenderingContext2D): void {
  const velvet = g.createRadialGradient(-0.2, -0.55, 0.05, 0, -0.2, 0.95)
  velvet.addColorStop(0, '#9d2b6b')
  velvet.addColorStop(0.5, '#4c0f3a')
  velvet.addColorStop(1, '#16041a')
  g.fillStyle = velvet
  g.beginPath()
  g.moveTo(-0.9, BAND_TOP + 0.04)
  g.bezierCurveTo(-0.85, -0.6, 0.85, -0.6, 0.9, BAND_TOP + 0.04)
  g.closePath()
  g.fill()
}

/** Cada ponta com um lado aceso e outro na sombra (chanfro). */
function bevels(g: CanvasRenderingContext2D): void {
  g.fillStyle = 'rgba(70,35,0,.42)'
  for (let i = 0; i < POINTS.length; i++) {
    const [x, y] = POINTS[i]
    const right = i < POINTS.length - 1 ? (x + POINTS[i + 1][0]) / 2 : 1
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(right, i < POINTS.length - 1 ? 0 : BAND_TOP)
    g.lineTo(x + (right - x) * 0.2, BAND_TOP + 0.03)
    g.closePath()
    g.fill()
  }
}

function paintCrown(g: CanvasRenderingContext2D, res: number): void {
  cap(g)
  g.shadowColor = '#ffb020'
  g.shadowBlur = 0.1 * res
  const metal = g.createLinearGradient(0, -1, 0, BAND_BOTTOM + 0.1)
  metal.addColorStop(0, '#fffbea')
  metal.addColorStop(0.3, '#ffe08a')
  metal.addColorStop(0.55, '#f5b82e')
  metal.addColorStop(0.72, '#c98a12')
  metal.addColorStop(0.86, '#8a5a0a')
  metal.addColorStop(1, '#3f2300')
  g.fillStyle = metal
  outline(g)
  g.fill()
  g.shadowBlur = 0
  g.globalCompositeOperation = 'source-atop'
  bevels(g)
  // Reflexo de arco-íris leve por cima do ouro.
  g.globalAlpha = 0.16
  g.fillStyle = spectrumStops(g.createLinearGradient(-1, 0, 1, 0))
  g.fillRect(-1.1, -1.1, 2.2, 1.7)
  g.globalAlpha = 1
  const shade = g.createLinearGradient(0, BAND_TOP - 0.02, 0, BAND_BOTTOM + 0.1)
  shade.addColorStop(0, 'rgba(255,240,200,.35)')
  shade.addColorStop(0.25, 'rgba(90,58,6,0)')
  shade.addColorStop(1, 'rgba(50,25,0,.75)')
  g.fillStyle = shade
  g.fillRect(-1.1, BAND_TOP - 0.02, 2.2, 0.5)
  g.globalCompositeOperation = 'source-over'
  g.strokeStyle = 'rgba(255,246,214,.85)'
  g.lineWidth = 0.014
  g.lineJoin = 'round'
  outline(g)
  g.stroke()
  g.strokeStyle = 'rgba(90,50,0,.8)'
  g.lineWidth = 0.02
  g.beginPath()
  g.moveTo(-0.99, BAND_TOP + 0.01)
  g.quadraticCurveTo(0, BAND_TOP + 0.14, 0.99, BAND_TOP + 0.01)
  g.stroke()
  for (let i = 0; i < TONES.length; i++) {
    const x = -0.84 + (i / (TONES.length - 1)) * 1.68
    gem(g, x, 0.23 + 0.05 * (1 - (x / 0.9) ** 2), 0.062, TONES[i].color, TONES[i].light)
  }
  for (const [x, y] of POINTS) gem(g, x, y - 0.04, x === 0 ? 0.085 : 0.065, '#fde68a', '#ffffff')
}

export interface Crown {
  piece: Piece
  /** Meia largura da coroa na tela (px) e onde o aro assenta. */
  half: number
  seatY: number
}

export function makeCrown(st: ApexStage, bakery: ApexBakery, wordW: number): Crown {
  const piece = makePiece(2.3, 2.3, 560)
  paintLater(bakery, CORONATION_MS - 200, piece, (g) => paintCrown(g, piece.res))
  // O aro assenta logo acima do acento do Á (que passa do topo da linha).
  const seat = st.wordY - st.wordPx * 0.72
  const half = Math.min(wordW * 0.32, st.w * 0.3, (seat - st.h * 0.025) / 1.52)
  return { piece, half, seatY: seat - half * (BAND_BOTTOM + 0.07) }
}

/** A coroa: luz branca descendo grande e virando ouro ao cravar; volta a brilhar no fim. */
export function drawCrown(
  ctx: CanvasRenderingContext2D,
  st: ApexStage,
  c: Crown,
  gold: Piece,
  rim: Piece,
  t: number
): void {
  if (t < CROWN_FROM) return
  const fall = crownAt(t)
  const fade = fadeAt(t)
  const y = -c.half * 1.6 + (c.seatY + c.half * 1.6) * fall
  const k = c.half * (2.4 - 1.4 * fall)
  const land = flashOf(t, CROWN_LAND_MS, 380)
  const white = 1 - easeOut(prog(t, CROWN_LAND_MS - 120, CROWN_LAND_MS + 500))
  ctx.globalCompositeOperation = 'lighter'
  glowAt(ctx, gold, st.cx, y - k * 0.3, k * (1.9 + land), (0.35 + 0.5 * land) * fade)
  if (land > 0) drawShell(ctx, rim, st.cx, c.seatY + c.half * 0.3, c.half * (1 + 4 * (1 - land)), t * 0.002, land, 0.4)
  ctx.globalCompositeOperation = 'source-over'
  ctx.save()
  ctx.translate(st.cx, y)
  ctx.globalAlpha = Math.min(1, prog(t, CROWN_FROM, CROWN_FROM + 160)) * fade
  drawPiece(ctx, c.piece, k)
  if (white > 0) {
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = white * fade
    drawPiece(ctx, c.piece, k)
    drawPiece(ctx, c.piece, k)
  }
  ctx.restore()
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
