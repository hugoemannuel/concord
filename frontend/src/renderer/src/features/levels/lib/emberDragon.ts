import { drawGlow } from './sceneKit'
import { blit, stamp } from './sceneSprite'
import type { DragonArt } from './emberDragonArt'
import { drawFront } from './emberDragonFront'
import { drawSoft } from './emberGlow'
import type { EmberStage } from './emberStage'
import type { EmberTex } from './emberTextures'
import { PASS_DIVE, PASS_FAR, passAt } from './emberTimeline'

/**
 * O dragão de fogo nos dois primeiros passes, visto de baixo: sai da cratera
 * e cruza o céu longe e pequeno; depois mergulha por cima da planície com as
 * asas cobrindo metade da tela. O corpo é uma fita de pele de rocha
 * recalculada num buffer fixo a cada quadro, com rachaduras de lava
 * pulsando por dentro, fumaça e brasas escorrendo da cauda. O terceiro passe
 * (de frente) fica em emberDragonFront.
 */

const SPINE = 26
const SEG = 15
const SHOULDER = 5
const SMOKE = 6

export interface Dragon {
  /** Espinha (x, y) no espaço local do dragão, reaproveitada a cada quadro. */
  spine: Float32Array
  /** Meia largura do corpo em cada vértebra. */
  half: Float32Array
  /** Desvio da rachadura acesa em cada vértebra (fração da meia largura). */
  crack: Float32Array
  /** Boca da cabeça de frente na tela (para o sopro). */
  mouth: { x: number; y: number; s: number }
  tex: EmberTex
}

export function makeDragon(r: () => number, tex: EmberTex): Dragon {
  const half = new Float32Array(SPINE)
  const crack = new Float32Array(SPINE)
  for (let j = 0; j < SPINE; j++) {
    const u = j / (SPINE - 1)
    half[j] = j < 3 ? 9 + j * 3 : j < 8 ? 22 + 2 * Math.sin(((j - 3) / 5) * Math.PI) : 22 * (1 - (j - 8) / (SPINE - 8)) ** 1.3 + 1.2 * (1 - u)
    crack[j] = (r() - 0.5) * 1.1
  }
  return { spine: new Float32Array(SPINE * 2), half, crack, mouth: { x: 0, y: 0, s: 0 }, tex }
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

/** Rachadura de lava ao longo do corpo, em zigue-zague, pulsando. */
function bodyCracks(ctx: CanvasRenderingContext2D, d: Dragon, pulse: number): void {
  const sp = d.spine
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  for (let j = 1; j < SPINE - 2; j++) ctx.lineTo(sp[j * 2], sp[j * 2 + 1] + d.crack[j] * d.half[j])
  ctx.strokeStyle = '#9a3412'
  ctx.globalAlpha = 0.45 * pulse
  ctx.lineWidth = 9
  ctx.stroke()
  ctx.strokeStyle = '#f97316'
  ctx.globalAlpha = pulse
  ctx.lineWidth = 2.6
  ctx.stroke()
  ctx.strokeStyle = '#fde68a'
  ctx.lineWidth = 0.9
  ctx.stroke()
  ctx.globalCompositeOperation = 'source-over'
}

function fillBody(ctx: CanvasRenderingContext2D, d: Dragon, alpha: number, pulse: number): void {
  const sp = d.spine
  ctx.beginPath()
  ctx.moveTo(sp[0], sp[1] - d.half[0])
  for (let j = 1; j < SPINE; j++) ctx.lineTo(sp[j * 2], sp[j * 2 + 1] - d.half[j])
  ctx.lineTo(sp[SPINE * 2 - 2] - 14, sp[SPINE * 2 - 1])
  for (let j = SPINE - 1; j >= 0; j--) ctx.lineTo(sp[j * 2], sp[j * 2 + 1] + d.half[j])
  ctx.closePath()
  ctx.globalAlpha = alpha
  ctx.fillStyle = d.tex.rock ?? '#120405'
  ctx.fill()
  // Espinhos escuros dos dois lados.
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
  ctx.fillStyle = '#0c0304'
  ctx.fill()
  bodyCracks(ctx, d, alpha * pulse)
  ctx.globalAlpha = alpha
}

/** Fumaça e brasas escorrendo do corpo e da cauda (no espaço do dragão). */
function trail(ctx: CanvasRenderingContext2D, d: Dragon, t: number, alpha: number): void {
  const sp = d.spine
  for (let k = 0; k < SMOKE; k++) {
    const j = 7 + k * 3
    const drift = ((t * 0.05 + k * 17) % 40) - 20
    stamp(ctx, d.tex.smoke, sp[j * 2] - 20 - k * 6, sp[j * 2 + 1] + drift, k + t * 0.001, 0.3 + 0.12 * k, alpha * 0.5 * (1 - k / SMOKE))
  }
  ctx.globalCompositeOperation = 'lighter'
  for (let j = 3; j < SPINE - 2; j += 3) {
    const f = 0.5 + 0.5 * Math.sin(t * 0.03 + j * 1.7)
    drawGlow(ctx, '#fb923c', sp[j * 2] - f * 30, sp[j * 2 + 1] + d.crack[j] * 40, 7, alpha * f)
  }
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
  const pulse = 0.65 + 0.35 * Math.sin(t * 0.012)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(ang)
  ctx.scale(s, s)
  ctx.globalAlpha = alpha
  trail(ctx, d, t, alpha)
  ctx.globalAlpha = alpha
  const wx = sp[SHOULDER * 2]
  const wy = sp[SHOULDER * 2 + 1]
  wing(ctx, art, wx, wy - 14, 1, beat)
  wing(ctx, art, wx, wy + 14, -1, beat)
  fillBody(ctx, d, alpha, pulse)
  blit(ctx, art.head)
  ctx.globalCompositeOperation = 'lighter'
  for (let e = -1; e <= 1; e += 2) {
    drawSoft(ctx, '#fbbf24', 72, 16 * e, 40, alpha * 0.55, 0.6)
    drawSoft(ctx, '#ffffff', 72, 16 * e, 18, alpha * 0.9, 0.5)
  }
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

export function drawDragon(ctx: CanvasRenderingContext2D, st: EmberStage, d: Dragon, art: DragonArt, t: number, k: number): void {
  farPass(ctx, st, d, art, t, k)
  divePass(ctx, st, d, art, t, k)
  drawFront(ctx, st, d, art, t, k)
}
