import type { ApexBakery } from './apexBake'
import { HUE_ORDER, spectrumStops } from './apexPalette'
import { makePiece, paintLater, type Piece } from './apexPaint'
import { drawShell } from './apexShell'
import type { ApexStage } from './apexStage'
import { CORONATION_MS, fadeAt, flashOf, LETTER_AT, LETTER_FALL, letterAt, SWEEP_FROM, SWEEP_TO } from './apexTimeline'
import { easeInOut, prog } from './sceneKit'

/**
 * A palavra LENDÁRIO desenhada pela cena (o título em DOM só guarda o lugar):
 * cada letra é uma peça com contorno escuro (legível em cima de qualquer
 * luz), degradê do arco-íris dos marcos ao longo da palavra, brilho por cima
 * e halo. As letras caem uma a uma e cravam com onda de choque e clarão; no
 * trono uma varrida de luz atravessa a palavra.
 */

export const WORD = 'LENDÁRIO'
export const APEX_FONT = "'Outfit Variable', 'Noto Sans', 'Helvetica Neue', Arial, sans-serif"
/** Espaço entre letras, como o título em DOM (0,18em). */
const SPACING = 0.18

export interface Word {
  letters: Piece[]
  /** Centro x de cada letra (px da tela). */
  xs: Float32Array
  /** Largura visível da palavra (px). */
  width: number
  px: number
}

/** Mede as letras (sem medida, como nos testes, usa uma largura média). */
function measure(c0: CanvasRenderingContext2D, px: number): number[] {
  c0.save()
  c0.font = `700 ${px}px ${APEX_FONT}`
  const widths = WORD.split('').map((ch) => {
    const m = c0.measureText(ch) as TextMetrics | undefined
    return typeof m?.width === 'number' && m.width > 0 ? m.width : px * 0.62
  })
  c0.restore()
  return widths
}

function paintLetter(g: CanvasRenderingContext2D, ch: string, px: number, x0: number, total: number, res: number): void {
  g.font = `700 ${px}px ${APEX_FONT}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineJoin = 'round'
  g.shadowColor = 'rgba(10,4,24,.9)'
  g.shadowBlur = px * 0.18 * res
  g.strokeStyle = '#140826'
  g.lineWidth = px * 0.1
  g.strokeText(ch, 0, px * 0.04)
  g.shadowBlur = 0
  const grad = g.createLinearGradient(-x0, 0, total - x0, 0)
  spectrumStops(grad)
  g.fillStyle = grad
  g.fillText(ch, 0, px * 0.04)
  g.globalCompositeOperation = 'source-atop'
  const shine = g.createLinearGradient(0, -px * 0.5, 0, px * 0.45)
  shine.addColorStop(0, 'rgba(255,255,255,.85)')
  shine.addColorStop(0.42, 'rgba(255,255,255,.12)')
  shine.addColorStop(0.5, 'rgba(255,255,255,0)')
  shine.addColorStop(1, 'rgba(40,10,60,.35)')
  g.fillStyle = shine
  g.fillRect(-px, -px, px * 2, px * 2)
  g.globalCompositeOperation = 'source-over'
}

export function makeWord(st: ApexStage, bakery: ApexBakery, c0: CanvasRenderingContext2D): Word {
  const px = st.wordPx
  const widths = measure(c0, px)
  const gap = px * SPACING
  const width = widths.reduce((a, b) => a + b, 0) + gap * (widths.length - 1)
  const xs = new Float32Array(widths.length)
  let x = st.cx - width / 2
  const letters = widths.map((lw, i) => {
    xs[i] = x + lw / 2
    const p = makePiece(lw + px * 0.6, px * 1.6, 360)
    const left = x - (st.cx - width / 2)
    paintLater(bakery, CORONATION_MS, p, (g) => paintLetter(g, WORD[i], px, left + lw / 2, width, p.res))
    x += lw + gap
    return p
  })
  return { letters, xs, width, px }
}

/** Uma letra caindo e cravando (com o clarão branco do impacto). */
function letter(ctx: CanvasRenderingContext2D, st: ApexStage, w: Word, i: number, t: number, fade: number): void {
  const u = letterAt(t, i)
  if (u <= 0) return
  const p = w.letters[i]
  const k = 1 + 1.8 * (1 - u) ** 2
  ctx.save()
  ctx.translate(w.xs[i], st.wordY - (1 - u) * w.px * 0.9)
  ctx.scale(k, k)
  ctx.globalAlpha = Math.min(1, u * 2.5) * fade
  if (p.tex) ctx.drawImage(p.tex.canvas, -p.w / 2, -p.h / 2, p.w, p.h)
  const hit = flashOf(t, LETTER_AT[i] + LETTER_FALL, 240)
  if (hit > 0 && p.tex) {
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = hit * 0.9 * fade
    ctx.drawImage(p.tex.canvas, -p.w / 2, -p.h / 2, p.w, p.h)
  }
  ctx.restore()
}

/** Ondas de choque de cada letra ao cravar. */
function shocks(ctx: CanvasRenderingContext2D, st: ApexStage, w: Word, rims: Piece[], t: number): void {
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < w.xs.length; i++) {
    const lt = t - LETTER_AT[i] - LETTER_FALL
    if (lt < 0 || lt > 520) continue
    const u = lt / 520
    drawShell(ctx, rims[HUE_ORDER[i % HUE_ORDER.length]], w.xs[i], st.wordY, w.px * (0.6 + 2.8 * u), i, Math.min(1, 1.4 * (1 - u) ** 1.3), 0.5)
  }
  ctx.globalCompositeOperation = 'source-over'
}

/** Varrida de luz atravessando a palavra (no trono). */
function sweep(ctx: CanvasRenderingContext2D, st: ApexStage, w: Word, t: number): void {
  const u = easeInOut(prog(t, SWEEP_FROM, SWEEP_TO))
  if (u <= 0 || u >= 1) return
  const x = st.cx - w.width / 2 - w.px + (w.width + w.px * 2) * u
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(x - w.px * 0.4, st.wordY - w.px)
  ctx.lineTo(x + w.px * 0.1, st.wordY - w.px)
  ctx.lineTo(x - w.px * 0.1, st.wordY + w.px)
  ctx.lineTo(x - w.px * 0.6, st.wordY + w.px)
  ctx.closePath()
  ctx.clip()
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < w.letters.length; i++) {
    const p = w.letters[i]
    if (!p.tex) continue
    ctx.globalAlpha = 0.85
    ctx.drawImage(p.tex.canvas, w.xs[i] - p.w / 2, st.wordY - p.h / 2, p.w, p.h)
  }
  ctx.restore()
  ctx.globalAlpha = 1
}

export function drawWord(ctx: CanvasRenderingContext2D, st: ApexStage, w: Word, rims: Piece[], t: number): void {
  if (t < LETTER_AT[0]) return
  const fade = fadeAt(t)
  shocks(ctx, st, w, rims, t)
  for (let i = 0; i < w.letters.length; i++) letter(ctx, st, w, i, t, fade)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  sweep(ctx, st, w, t)
}
