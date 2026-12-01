import { blit, stamp } from './sceneSprite'
import type { Dragon } from './emberDragon'
import type { DragonArt } from './emberDragonArt'
import { drawSoft } from './emberGlow'
import type { EmberStage } from './emberStage'
import { mouthAt, PASS_FRONT, passAt } from './emberTimeline'

/**
 * O terceiro passe do dragão: vem de frente, o pescoço serpenteando de volta
 * até a cratera, as asas batendo, e a cabeça cresce até as mandíbulas
 * encherem a tela. Quando a boca abre, as presas ficam em silhueta contra a
 * bola de fogo turbulenta da garganta (miolo branco, amarelo, laranja e
 * borda violeta), e o ar treme. As rachaduras da cara pulsam por dentro.
 */

const THROAT = 10
const NOSTRIL_SMOKE = 3

/** O pescoço some atrás da cabeça, serpenteando de volta para a cratera. */
function neck(ctx: CanvasRenderingContext2D, st: EmberStage, d: Dragon, x: number, y: number, s: number, t: number, pulse: number): void {
  const bx = st.cx
  const by = st.craterY
  const sway = Math.sin(t * 0.006) * st.w * 0.08
  const my = (y + by) / 2
  ctx.beginPath()
  ctx.moveTo(x - 120 * s, y)
  ctx.quadraticCurveTo(bx - st.w * 0.1 + sway, my, bx - 6, by)
  ctx.lineTo(bx + 6, by)
  ctx.quadraticCurveTo(bx + st.w * 0.08 + sway, my, x + 120 * s, y)
  ctx.closePath()
  ctx.fillStyle = d.tex.rock ?? '#100405'
  ctx.fill()
  ctx.globalCompositeOperation = 'lighter'
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.quadraticCurveTo(bx + sway, my, bx, by)
  ctx.strokeStyle = '#9a3412'
  ctx.globalAlpha *= 0.5 * pulse
  ctx.lineWidth = Math.max(3, 18 * s)
  ctx.stroke()
  ctx.strokeStyle = '#f97316'
  ctx.globalAlpha *= 2
  ctx.lineWidth = Math.max(1, 4 * s)
  ctx.stroke()
  ctx.globalCompositeOperation = 'source-over'
}

function wings(ctx: CanvasRenderingContext2D, art: DragonArt, x: number, y: number, s: number, t: number): void {
  const beat = 0.5 - 0.5 * Math.cos(t * 0.013)
  for (let side = -1; side <= 1; side += 2) {
    ctx.save()
    ctx.translate(x + side * 150 * s, y + 20 * s)
    ctx.scale(side * s * 1.8, s * 1.8)
    ctx.rotate(-0.25 - 0.55 * (1 - beat))
    ctx.scale(1, -1 + 0.45 * beat)
    blit(ctx, art.wing)
    ctx.restore()
  }
}

/** A bola de fogo da garganta: borda violeta, chamas girando, miolo branco. */
function throat(ctx: CanvasRenderingContext2D, d: Dragon, open: number, t: number, alpha: number): void {
  const { x, y, s } = d.mouth
  ctx.globalCompositeOperation = 'lighter'
  drawSoft(ctx, '#7c3aed', x, y, 150 * s * open, 0.8 * alpha * open, 0.8)
  drawSoft(ctx, '#dc2626', x, y, 115 * s * open, 0.7 * alpha * open, 0.8)
  for (let i = 0; i < THROAT; i++) {
    const a = i * 0.9 + t * 0.005 * (i % 2 ? 1 : -1)
    const dist = 34 * s * open * (0.6 + 0.4 * Math.sin(t * 0.011 + i))
    const sp = i % 3 === 0 ? d.tex.flameHot : i % 3 === 1 ? d.tex.flameWarm : d.tex.flameRed
    stamp(ctx, sp, x + Math.cos(a) * dist, y + Math.sin(a) * dist * 0.6, a, s * open * (0.8 + 0.3 * Math.sin(t * 0.017 + i)), alpha * 0.5)
  }
  drawSoft(ctx, '#fbbf24', x, y, 50 * s * open, 0.25 * alpha * open, 0.7)
  drawSoft(ctx, '#ffffff', x, y, 14 * s * open, 0.5 * alpha * open, 0.7)
  ctx.globalCompositeOperation = 'source-over'
}

/** Fumaça saindo das narinas e subindo. */
function nostrils(ctx: CanvasRenderingContext2D, d: Dragon, t: number, alpha: number): void {
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < NOSTRIL_SMOKE; i++) {
      const ph = ((t * 0.0012 + i / NOSTRIL_SMOKE + (side > 0 ? 0.5 : 0)) % 1)
      stamp(ctx, d.tex.smoke, side * (34 + ph * 60), 70 - ph * 120, ph * 2, 0.5 + ph * 0.9, alpha * 0.6 * (1 - ph))
    }
  }
}

/** Cara, mandíbula e os brilhos dela, no espaço da cara (escala `s`). */
function face(ctx: CanvasRenderingContext2D, d: Dragon, art: DragonArt, jaw: number, t: number, alpha: number, pulse: number): void {
  blit(ctx, art.jaw)
  ctx.save()
  ctx.translate(0, -jaw)
  blit(ctx, art.face)
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = alpha * pulse
  blit(ctx, art.faceGlow)
  for (let e = -1; e <= 1; e += 2) {
    drawSoft(ctx, '#f97316', e * 108, -50, 130, alpha * 0.45 * pulse, 0.55)
    drawSoft(ctx, '#ffffff', e * 108, -50, 52, alpha * 0.8, 0.3)
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = alpha
  nostrils(ctx, d, t, alpha)
  ctx.restore()
}

/** Passe 3: de frente, a cabeça cresce até as mandíbulas encherem a tela. */
export function drawFront(ctx: CanvasRenderingContext2D, st: EmberStage, d: Dragon, art: DragonArt, t: number, k: number): void {
  if (t < PASS_FRONT[0]) return
  const pp = passAt(t, PASS_FRONT)
  const p = pp < 0 ? 1 : pp
  const s0 = (st.w * 0.06) / 400
  const s1 = Math.max(st.w * 1.55, st.h * 1.9) / 400
  const s = s0 * (s1 / s0) ** (p ** 1.6)
  const x = st.cx + Math.sin(p * 5) * st.w * 0.05 * (1 - p)
  // A boca fica na tela: quanto maior a cara, mais ela sobe.
  const target = st.h * 0.56 - 150 * s
  const y = st.craterY * 0.75 + (Math.min(st.ny - st.h * 0.1, target) - st.craterY * 0.75) * (1 - (1 - p) ** 2)
  const open = mouthAt(t)
  const jaw = 80 + 150 * open
  d.mouth.x = x
  d.mouth.y = y + ((112 + jaw) / 2) * s
  d.mouth.s = s
  const alpha = k * Math.min(1, p * 6)
  const pulse = 0.7 + 0.3 * Math.sin(t * 0.014)
  ctx.globalAlpha = alpha
  neck(ctx, st, d, x, y, s, t, pulse)
  ctx.globalAlpha = alpha
  wings(ctx, art, x, y, s, t)
  if (open > 0) {
    drawSoft(ctx, '#1a0302', d.mouth.x, d.mouth.y, 120 * s, alpha * open, ((jaw - 100) / 2 + 30) / 120)
    throat(ctx, d, open, t, alpha)
  }
  // O ar treme na frente da boca: a cara balança de leve.
  const shimmer = 0.006 * open
  ctx.save()
  ctx.translate(x, y + jaw * s)
  ctx.scale(s * (1 + shimmer * Math.sin(t * 0.05)), s * (1 + shimmer * Math.cos(t * 0.043)))
  ctx.globalAlpha = alpha
  face(ctx, d, art, jaw, t, alpha, pulse)
  ctx.restore()
  // A luz da garganta vaza e acende a cara por baixo.
  if (open > 0) {
    ctx.globalCompositeOperation = 'lighter'
    drawSoft(ctx, '#c2410c', d.mouth.x, d.mouth.y - 60 * s, 260 * s, 0.4 * alpha * open, 0.6)
    ctx.globalCompositeOperation = 'source-over'
  }
  ctx.globalAlpha = 1
}
