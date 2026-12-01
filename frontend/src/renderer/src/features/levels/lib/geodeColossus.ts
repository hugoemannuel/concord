import { colossusSprite, fistSprite } from './geodeColossusArt'
import type { GeodeStage } from './geodeStage'
import { COLOSSUS_FROM, EYES_AT, GEODE_IMPACT_MS, PUNCH_FROM } from './geodeTimeline'
import { drawGlow, easeIn, easeInOut, easeOut, glow, prog } from './sceneKit'
import { blit, type Sprite } from './sceneSprite'

/**
 * Ato 4 do marco 50: o guardião de cristal acorda dentro da parede do fundo
 * (sobe devagar, os veios acendem), os olhos se acendem com um risco de luz e
 * ele recolhe o braço e soca a câmera: o punho cresce até o ponto do impacto,
 * onde a tela racha.
 */

export interface Colossus {
  body: Sprite
  fist: Sprite
  /** Tamanho da caixa do corpo (px) e onde fica o topo da cabeça. */
  S: number
  x: number
  top: number
  /** Ponto do impacto na tela (centro dos nós dos dedos). */
  hitX: number
  hitY: number
  /** Largura do punho no impacto (px). */
  fistW: number
  /** Luz da parede atrás do corpo (a silhueta escura recorta nela). */
  back: CanvasGradient
}

export function makeColossus(st: GeodeStage, r: () => number, c0: CanvasRenderingContext2D): Colossus {
  const S = Math.min(st.w * 1.3, st.h * 1.45)
  const fistW = Math.min(st.w * 0.62, st.h * 0.7)
  const cy = S * 0.3
  const back = c0.createRadialGradient(st.cx, cy, 0, st.cx, cy, S * 0.75)
  back.addColorStop(0, 'rgba(240,171,252,.75)')
  back.addColorStop(0.35, 'rgba(168,85,247,.45)')
  back.addColorStop(1, 'rgba(76,29,149,0)')
  return {
    back,
    body: colossusSprite(S, r),
    fist: fistSprite(fistW * 0.5, r),
    S,
    x: st.cx,
    top: st.h * 0.02,
    hitX: st.cx + st.w * 0.04,
    hitY: st.ny + st.fontPx * 0.1,
    fistW
  }
}

/** Quanto o colosso já apareceu (0–1) e quanto subiu de dentro da parede. */
const showAt = (t: number): number => easeOut(prog(t, COLOSSUS_FROM, COLOSSUS_FROM + 260))

/** O corpo dentro da parede (antes das paredes e do chão). */
export function drawColossusBody(
  ctx: CanvasRenderingContext2D,
  st: GeodeStage,
  col: Colossus,
  t: number
): void {
  const k = showAt(t)
  if (k <= 0 || t > GEODE_IMPACT_MS + 40) return
  const rise = (1 - k) * st.h * 0.12 - easeInOut(prog(t, PUNCH_FROM, GEODE_IMPACT_MS)) * st.h * 0.04
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = k
  ctx.fillStyle = col.back
  ctx.fillRect(0, 0, st.w, st.h)
  ctx.globalCompositeOperation = 'source-over'
  ctx.save()
  ctx.translate(col.x, col.top + rise)
  ctx.globalAlpha = k
  blit(ctx, col.body)
  ctx.restore()
  // Brilho por trás (a parede acende) e os olhos.
  ctx.globalCompositeOperation = 'lighter'
  drawGlow(ctx, '#7e22ce', col.x, col.top + rise + col.S * 0.3, col.S * 0.5, 0.35 * k)
  drawEyes(ctx, st, col, t, rise)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** Olhos: acendem com um clarão e um risco de luz horizontal. */
function drawEyes(
  ctx: CanvasRenderingContext2D,
  st: GeodeStage,
  col: Colossus,
  t: number,
  rise: number
): void {
  const lit = prog(t, EYES_AT, EYES_AT + 90)
  if (lit <= 0) return
  const flare = 1 - prog(t, EYES_AT + 40, EYES_AT + 420)
  const y = col.top + rise + col.S * 0.256
  const g = glow('#f0abfc')
  const S = col.S
  for (let side = -1; side <= 1; side += 2) {
    const x = col.x + side * S * 0.036
    drawGlow(ctx, '#e879f9', x, y, S * 0.03 * (1 + flare), lit)
    // Fenda inclinada (bravo): mais baixa perto do nariz.
    ctx.globalAlpha = lit
    ctx.strokeStyle = '#ffffff'
    ctx.lineCap = 'round'
    ctx.lineWidth = S * 0.0075
    ctx.beginPath()
    ctx.moveTo(x + side * S * 0.022, y - S * 0.007)
    ctx.lineTo(x - side * S * 0.018, y + S * 0.005)
    ctx.stroke()
    // Risco de luz (brilho achatado).
    const len = S * (0.08 + 0.35 * flare)
    ctx.globalAlpha = lit * (0.5 + 0.5 * flare)
    ctx.drawImage(g, x - len, y - S * 0.006, len * 2, S * 0.012)
  }
  ctx.globalAlpha = 1
  drawGlow(ctx, '#ffffff', col.x, y, st.w * 0.12 * flare, 0.3 * flare)
}

/** Posição e escala do punho no instante t (escreve em `out`). */
function fistAt(col: Colossus, t: number, out: { x: number; y: number; s: number }): void {
  const sx = col.x + col.S * 0.5
  const sy = col.top + col.S * 0.42
  const wind = easeInOut(prog(t, PUNCH_FROM, PUNCH_FROM + 70))
  const go = easeIn(prog(t, PUNCH_FROM + 50, GEODE_IMPACT_MS))
  const bx = sx + col.S * 0.06 * wind
  const by = sy - col.S * 0.08 * wind
  out.x = bx + (col.hitX - bx) * go
  out.y = by + (col.hitY - by) * go
  out.s = (0.22 - 0.05 * wind) + 1.78 * go ** 1.5
}

const P = { x: 0, y: 0, s: 0 }

/** O braço e o punho vindo na câmera (na frente de tudo), com rastro. */
export function drawFist(ctx: CanvasRenderingContext2D, st: GeodeStage, col: Colossus, t: number): void {
  if (t < PUNCH_FROM || t > GEODE_IMPACT_MS + 40) return
  const sx = col.x + col.S * 0.5
  const sy = col.top + col.S * 0.4
  fistAt(col, t, P)
  // Braço: faixa que afina do ombro ao punho.
  ctx.fillStyle = '#1d0b36'
  ctx.strokeStyle = '#a855f7'
  ctx.lineWidth = 2 * st.unit
  const wa = col.S * 0.07
  const wb = col.fistW * 0.3 * P.s
  ctx.beginPath()
  ctx.moveTo(sx - wa, sy - wa * 0.3)
  ctx.lineTo(sx + wa, sy + wa * 0.3)
  ctx.lineTo(P.x + wb, P.y + wb * 0.5)
  ctx.lineTo(P.x - wb, P.y + wb * 0.2)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()
  // Rastro (o punho de um instante atrás, apagado) e o punho.
  for (let k = 2; k >= 0; k--) {
    fistAt(col, t - k * 18, P)
    ctx.save()
    ctx.translate(P.x, P.y)
    ctx.scale(P.s, P.s)
    ctx.globalAlpha = k ? 0.22 / k : 1
    blit(ctx, col.fist)
    ctx.restore()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'lighter'
  drawGlow(ctx, '#e879f9', P.x, P.y - col.fistW * 0.2 * P.s, col.fistW * 0.6 * P.s, 0.5 * P.s)
  ctx.globalCompositeOperation = 'source-over'
}
