import type { ApexBakery } from './apexBake'
import { SPECTRUM } from './apexPalette'
import { makePiece, paintLater, type Piece } from './apexPaint'
import type { ApexStage } from './apexStage'
import { fadeAt, WINGS_FROM, wingsAt } from './apexTimeline'
import { drawGlow, rng } from './sceneKit'

/**
 * As asas de luz que abrem atrás da palavra, de ponta a ponta da tela: três
 * fileiras de penas (coberteiras, secundárias e as primárias longas),
 * pintadas em luz somada com o arco-íris dos marcos da raiz à ponta e a haste
 * branca. Uma peça (a asa direita); a esquerda é o espelho.
 */

/** Ponto da borda de ataque da asa (u de 0 na raiz a 1 na ponta), em unidades da peça (envergadura 1). */
function edge(u: number, out: { x: number; y: number }): void {
  out.x = u * 0.98
  out.y = -0.22 - 0.42 * Math.sin(u * Math.PI * 0.62) + 0.1 * u * u
}

function feather(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  a: number,
  len: number,
  wide: number,
  color: string
): void {
  const tx = x + Math.cos(a) * len
  const ty = y + Math.sin(a) * len
  const nx = -Math.sin(a) * wide
  const ny = Math.cos(a) * wide
  const grad = g.createLinearGradient(x, y, tx, ty)
  grad.addColorStop(0, 'rgba(255,255,255,.35)')
  grad.addColorStop(0.3, color)
  grad.addColorStop(1, color)
  g.fillStyle = grad
  g.beginPath()
  g.moveTo(x, y)
  g.bezierCurveTo(x + (tx - x) * 0.3 + nx, y + (ty - y) * 0.3 + ny, tx + nx * 0.5, ty + ny * 0.5, tx, ty)
  g.bezierCurveTo(tx - nx * 0.3, ty - ny * 0.3, x + (tx - x) * 0.4 - nx * 0.5, y + (ty - y) * 0.4 - ny * 0.5, x, y)
  g.fill()
}

function paintWing(g: CanvasRenderingContext2D, seed: number): void {
  const r = rng(seed)
  const p = { x: 0, y: 0 }
  g.globalCompositeOperation = 'lighter'
  g.scale(0.64, 0.64)
  // Brilho por baixo das penas (o volume da asa).
  for (let i = 0; i < 60; i++) {
    const u = r()
    edge(u, p)
    drawGlow(g, SPECTRUM[Math.min(SPECTRUM.length - 1, Math.floor(u * SPECTRUM.length))], p.x + 0.1 * u, p.y + 0.18 + 0.12 * u, 0.12 + 0.12 * u, 0.07)
  }
  const rows = [
    { n: 20, len: 0.56, alpha: 0.26, wide: 0.17 },
    { n: 24, len: 0.34, alpha: 0.3, wide: 0.22 },
    { n: 28, len: 0.18, alpha: 0.36, wide: 0.28 }
  ]
  for (const row of rows) {
    for (let i = 0; i < row.n; i++) {
      const u = i / (row.n - 1)
      edge(u, p)
      const a = Math.PI * 0.5 - u * 1.3 + (r() - 0.5) * 0.06
      const len = row.len * (0.55 + 0.75 * u) * (0.92 + r() * 0.16)
      g.globalAlpha = row.alpha * (0.75 + 0.25 * r())
      const color = SPECTRUM[Math.min(SPECTRUM.length - 1, Math.floor(u * SPECTRUM.length))]
      feather(g, p.x, p.y, a, len, len * row.wide, color)
      g.strokeStyle = '#ffffff'
      g.globalAlpha = row.alpha * 0.5
      g.lineWidth = 0.004
      g.beginPath()
      g.moveTo(p.x, p.y)
      g.lineTo(p.x + Math.cos(a) * len * 0.85, p.y + Math.sin(a) * len * 0.85)
      g.stroke()
    }
  }
  g.globalAlpha = 1
  for (let i = 0; i < 40; i++) {
    edge(r(), p)
    drawGlow(g, '#ffffff', p.x, p.y, 0.02 + r() * 0.03, 0.4)
  }
}

export interface Wings {
  piece: Piece
  span: number
  /** Inclinação para cima (no celular em pé as asas sobem mais). */
  tilt: number
}

export function makeWings(st: ApexStage, bakery: ApexBakery, seed: number): Wings {
  const piece = makePiece(2.2, 2.2, 512)
  paintLater(bakery, WINGS_FROM, piece, (g) => paintWing(g, seed))
  const tall = st.h > st.w * 1.3
  return { piece, span: tall ? st.w * 0.66 : Math.min(st.w * 0.52, st.h * 1.1), tilt: tall ? -0.5 : 0 }
}

/** Uma asa (`side` ±1), de cima ou o reflexo de baixo (`below`). */
function wing(
  ctx: CanvasRenderingContext2D,
  st: ApexStage,
  wg: Wings,
  side: number,
  below: boolean,
  angle: number,
  s: number
): void {
  if (!wg.piece.tex) return
  ctx.save()
  ctx.translate(st.cx + side * st.wordPx * 0.4, st.wordY + (below ? st.wordPx * 0.3 : 0))
  ctx.scale(side, below ? -0.62 : 1)
  ctx.rotate(angle + (below ? 0.25 : 0))
  ctx.drawImage(wg.piece.tex.canvas, -1.1 * s, -1.1 * s, 2.2 * s, 2.2 * s)
  ctx.restore()
}

/** As asas abrindo (dobradas para cima no começo), o par de baixo refletido, e respirando depois. */
export function drawWings(ctx: CanvasRenderingContext2D, st: ApexStage, wg: Wings, t: number): void {
  const open = wingsAt(t)
  if (open <= 0) return
  const breath = Math.sin((t - WINGS_FROM) * 0.004) * 0.04 * open
  const s = wg.span * (0.35 + 0.65 * open)
  const angle = -(1 - open) * 1.1 + breath + wg.tilt
  const alpha = Math.min(1, open * 1.4) * fadeAt(t)
  ctx.globalCompositeOperation = 'lighter'
  for (const side of [-1, 1]) {
    ctx.globalAlpha = alpha * 0.4
    wing(ctx, st, wg, side, true, angle, s * 0.85)
    ctx.globalAlpha = alpha * 0.95
    wing(ctx, st, wg, side, false, angle, s)
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
