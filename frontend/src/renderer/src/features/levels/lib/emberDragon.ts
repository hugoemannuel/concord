import { blit } from './sceneSprite'
import type { DragonArt } from './emberDragonArt'
import { drawSoft } from './emberGlow'
import type { EmberStage } from './emberStage'
import { mouthAt, PASS_DIVE, PASS_FAR, PASS_FRONT, passAt } from './emberTimeline'

/**
 * O dragão de fogo e os três passes: sai da cratera e cruza o céu longe e
 * pequeno; mergulha por cima da planície com as asas cobrindo metade da tela;
 * e vem de frente, a cabeça enchendo a tela, abrindo a boca acesa. Nos dois
 * primeiros é visto de baixo (asas abertas para os lados, corpo serpenteando
 * numa fita recalculada num buffer fixo a cada quadro).
 */

const SPINE = 26
const SEG = 15
const SHOULDER = 5

export interface Dragon {
  /** Espinha (x, y) no espaço local do dragão, reaproveitada a cada quadro. */
  spine: Float32Array
  /** Meia largura do corpo em cada vértebra. */
  half: Float32Array
  /** Boca da cabeça de frente na tela (para o sopro). */
  mouth: { x: number; y: number; s: number }
}

export function makeDragon(): Dragon {
  const half = new Float32Array(SPINE)
  for (let j = 0; j < SPINE; j++) {
    const u = j / (SPINE - 1)
    half[j] = j < 3 ? 9 + j * 3 : j < 8 ? 22 + 2 * Math.sin(((j - 3) / 5) * Math.PI) : 22 * (1 - (j - 8) / (SPINE - 8)) ** 1.3 + 1.2 * (1 - u)
  }
  return { spine: new Float32Array(SPINE * 2), half, mouth: { x: 0, y: 0, s: 0 } }
}

/** Ponto de uma curva cúbica (a trajetória de um passe), num objeto reaproveitado. */
const tmp = { x: 0, y: 0, a: 0 }
function cubic(p: number, x0: number, y0: number, x1: number, y1: number, x2: number, y2: number, x3: number, y3: number): void {
  const q = 1 - p
  tmp.x = q * q * q * x0 + 3 * q * q * p * x1 + 3 * q * p * p * x2 + p * p * p * x3
  tmp.y = q * q * q * y0 + 3 * q * q * p * y1 + 3 * q * p * p * y2 + p * p * p * y3
  const dx = 3 * q * q * (x1 - x0) + 6 * q * p * (x2 - x1) + 3 * p * p * (x3 - x2)
  const dy = 3 * q * q * (y1 - y0) + 6 * q * p * (y2 - y1) + 3 * p * p * (y3 - y2)
  tmp.a = Math.atan2(dy, dx)
}

function fillBody(ctx: CanvasRenderingContext2D, d: Dragon): void {
  const sp = d.spine
  ctx.beginPath()
  ctx.moveTo(sp[0], sp[1] - d.half[0])
  for (let j = 1; j < SPINE; j++) ctx.lineTo(sp[j * 2], sp[j * 2 + 1] - d.half[j])
  ctx.lineTo(sp[SPINE * 2 - 2] - 14, sp[SPINE * 2 - 1])
  for (let j = SPINE - 1; j >= 0; j--) ctx.lineTo(sp[j * 2], sp[j * 2 + 1] + d.half[j])
  ctx.closePath()
  ctx.fillStyle = '#120405'
  ctx.fill()
  ctx.strokeStyle = '#8a1f12'
  ctx.lineWidth = 1.5
  ctx.stroke()
  // Espinhos nos dois lados e a veia de lava do meio.
  ctx.beginPath()
  for (let j = 2; j < SPINE - 3; j += 2) {
    const x = sp[j * 2]
    const y = sp[j * 2 + 1]
    const h = d.half[j]
    ctx.moveTo(x + 5, y - h)
    ctx.lineTo(x - 8, y - h - 4 - h * 0.35)
    ctx.lineTo(x - 5, y - h)
    ctx.moveTo(x + 5, y + h)
    ctx.lineTo(x - 8, y + h + 4 + h * 0.35)
    ctx.lineTo(x - 5, y + h)
  }
  ctx.fill()
  ctx.globalCompositeOperation = 'lighter'
  ctx.beginPath()
  ctx.moveTo(sp[0], sp[1])
  for (let j = 1; j < SPINE - 1; j++) ctx.lineTo(sp[j * 2], sp[j * 2 + 1])
  ctx.strokeStyle = '#f97316'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.strokeStyle = '#fde68a'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.globalCompositeOperation = 'source-over'
}

/** Asa aberta para um lado (`side` ±1), encurtando na batida (`beat` 0–1). */
function wing(ctx: CanvasRenderingContext2D, art: DragonArt, x: number, y: number, side: number, beat: number): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(1, side)
  ctx.rotate(-Math.PI / 2 - 0.5 + 0.3 * beat)
  ctx.scale(1 - 0.5 * beat, 1)
  blit(ctx, art.wing)
  ctx.restore()
}

/** Dragão visto de baixo em (x, y), voando no ângulo `ang`, escala `s`. */
function drawFlying(ctx: CanvasRenderingContext2D, d: Dragon, art: DragonArt, x: number, y: number, s: number, ang: number, t: number, flapRate: number, alpha: number): void {
  const sp = d.spine
  for (let j = 0; j < SPINE; j++) {
    sp[j * 2] = -6 - j * SEG
    sp[j * 2 + 1] = 16 * Math.sin(j * 0.42 - t * 0.011) * Math.min(1, j / 5)
  }
  const beat = 0.5 - 0.5 * Math.cos(t * flapRate)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(ang)
  ctx.scale(s, s)
  ctx.globalAlpha = alpha
  const wx = sp[SHOULDER * 2]
  const wy = sp[SHOULDER * 2 + 1]
  wing(ctx, art, wx, wy - 14, 1, beat)
  wing(ctx, art, wx, wy + 14, -1, beat)
  fillBody(ctx, d)
  blit(ctx, art.head)
  ctx.globalCompositeOperation = 'lighter'
  drawSoft(ctx, '#ffffff', 72, 16, 22, alpha * 0.8, 0.5)
  drawSoft(ctx, '#ffffff', 72, -16, 22, alpha * 0.8, 0.5)
  ctx.globalCompositeOperation = 'source-over'
  ctx.restore()
  ctx.globalAlpha = 1
}

/** Passe 1: sai da cratera e cruza o céu longe, pequeno, contra a coluna de fogo. */
function farPass(ctx: CanvasRenderingContext2D, st: EmberStage, d: Dragon, art: DragonArt, t: number, k: number): void {
  const p = passAt(t, PASS_FAR)
  if (p < 0) return
  const { w, cx, craterY } = st
  cubic(p, cx, craterY + 30, cx - w * 0.02, craterY * 0.15, cx + w * 0.22, st.h * 0.02, w * 1.25, st.h * 0.16)
  drawFlying(ctx, d, art, tmp.x, tmp.y, st.unit * (0.26 + 0.14 * p), tmp.a, t, 0.018, k * Math.min(1, p * 8))
}

/** Passe 2: mergulha de cima à direita, perto da câmera, e sai embaixo à esquerda. */
function divePass(ctx: CanvasRenderingContext2D, st: EmberStage, d: Dragon, art: DragonArt, t: number, k: number): void {
  const p = passAt(t, PASS_DIVE)
  if (p < 0) return
  const { w, h } = st
  cubic(p, w * 1.2, -h * 0.3, w * 0.78, h * 0.12, w * 0.42, h * 0.5, -w * 0.5, h * 1.4)
  const s = Math.max(w, h * 1.2) * 0.00062 * (0.55 + 2.4 * p ** 1.7)
  drawFlying(ctx, d, art, tmp.x, tmp.y, s, tmp.a, t, 0.012, k)
}

/** Passe 3: de frente, a cabeça cresce até encher a tela e a boca abre. */
function frontPass(ctx: CanvasRenderingContext2D, st: EmberStage, d: Dragon, art: DragonArt, t: number, k: number): void {
  if (t < PASS_FRONT[0]) return
  const pp = passAt(t, PASS_FRONT)
  const p = pp < 0 ? 1 : pp
  const s0 = (st.w * 0.06) / 400
  const s1 = Math.max(st.w * 1.2, st.h * 1.4) / 400
  const s = s0 * (s1 / s0) ** (p ** 1.6)
  const x = st.cx + Math.sin(p * 5) * st.w * 0.05 * (1 - p)
  const y = st.craterY * 0.75 + (st.ny - st.h * 0.06 - st.craterY * 0.75) * (1 - (1 - p) ** 2)
  const mouth = mouthAt(t)
  const jaw = 80 + 150 * mouth
  d.mouth.x = x
  d.mouth.y = y + ((112 + jaw) / 2) * s
  d.mouth.s = s
  const alpha = k * Math.min(1, p * 6)
  ctx.globalAlpha = alpha
  frontNeck(ctx, st, x, y, s)
  const beat = 0.5 - 0.5 * Math.cos(t * 0.013)
  for (let side = -1; side <= 1; side += 2) {
    ctx.save()
    ctx.translate(x + side * 150 * s, y + 20 * s)
    ctx.scale(side * s * 1.7, s * 1.7)
    ctx.rotate(-0.25 - 0.55 * (1 - beat))
    ctx.scale(1, -1 + 0.45 * beat)
    blit(ctx, art.wing)
    ctx.restore()
  }
  ctx.globalAlpha = alpha
  if (mouth > 0) {
    ctx.beginPath()
    ctx.ellipse(d.mouth.x, d.mouth.y, 92 * s, ((jaw - 100) / 2 + 14) * s, 0, 0, Math.PI * 2)
    ctx.fillStyle = '#3a0805'
    ctx.fill()
  }
  ctx.globalCompositeOperation = 'lighter'
  drawSoft(ctx, '#fb923c', d.mouth.x, d.mouth.y, 110 * s * mouth, alpha * mouth, 0.6)
  drawSoft(ctx, '#fff7d6', d.mouth.x, d.mouth.y, 170 * s * mouth, alpha * mouth, 0.7)
  drawSoft(ctx, '#818cf8', d.mouth.x, d.mouth.y, 70 * s * mouth, alpha * mouth, 0.6)
  ctx.globalCompositeOperation = 'source-over'
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(s, s)
  ctx.save()
  ctx.translate(0, jaw)
  blit(ctx, art.jaw)
  ctx.restore()
  blit(ctx, art.face)
  ctx.globalCompositeOperation = 'lighter'
  const flick = 0.8 + 0.2 * Math.sin(t * 0.07)
  drawSoft(ctx, '#ffffff', 108, -50, 60, alpha * flick, 0.3)
  drawSoft(ctx, '#ffffff', -108, -50, 60, alpha * flick, 0.3)
  ctx.globalCompositeOperation = 'source-over'
  ctx.restore()
  ctx.globalAlpha = 1
}

/** O pescoço some atrás da cabeça, de volta para a cratera (dá profundidade). */
function frontNeck(ctx: CanvasRenderingContext2D, st: EmberStage, x: number, y: number, s: number): void {
  const bx = st.cx
  const by = st.craterY
  ctx.beginPath()
  ctx.moveTo(x - 120 * s, y)
  ctx.quadraticCurveTo(bx - st.w * 0.12, (y + by) / 2, bx - 6, by)
  ctx.lineTo(bx + 6, by)
  ctx.quadraticCurveTo(bx + st.w * 0.1, (y + by) / 2, x + 120 * s, y)
  ctx.closePath()
  ctx.fillStyle = '#100405'
  ctx.fill()
  ctx.globalCompositeOperation = 'lighter'
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.quadraticCurveTo(bx + st.w * 0.01, (y + by) / 2, bx, by)
  ctx.strokeStyle = '#f97316'
  ctx.lineWidth = Math.max(1.5, 8 * s)
  ctx.stroke()
  ctx.globalCompositeOperation = 'source-over'
}

export function drawDragon(ctx: CanvasRenderingContext2D, st: EmberStage, d: Dragon, art: DragonArt, t: number, k: number): void {
  farPass(ctx, st, d, art, t, k)
  divePass(ctx, st, d, art, t, k)
  frontPass(ctx, st, d, art, t, k)
}
