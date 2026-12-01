import { drawGlow, easeInOut, prog } from './sceneKit'
import { makeSprite } from './sceneSprite'
import { drawLeviathan, type Leviathan } from './tideLeviathan'
import type { TideStage } from './tideStage'
import { CRASH_FULL, WAVE_LAYERS } from './tideTimeline'

/**
 * A onda do marco 40: três paredes de água sobem do horizonte (as de trás
 * mais escuras e baixas, a da frente chega no topo da tela), cada uma com um
 * pico, crista de espuma e névoa, água subindo pela face, spray soprado,
 * brilho por dentro, o clarão dos raios e o leviatã aparecendo dentro da
 * onda da frente. Perfis e degradês montados
 * uma vez; por quadro só se recalcula a altura de cada ponto num array já
 * alocado.
 */

const STEPS = 40
/** Ladrilho da textura da face (riscos de água subindo). */
const FACE_W = 180
const FACE_H = 240
const LIT = '#8fbcff'
const CREST_GLOW = '#93c5fd'

/** Paradas do degradê (crista → pé da tela), de trás para a frente. */
const TONES = [
  ['#5f8ad8', '#2f5cb4', '#13307a', '#071a4a', '#030b26'],
  ['#a9d2ff', '#4a90ee', '#163f9e', '#071c55', '#020a26'],
  ['#effaff', '#86cbff', '#2a74e0', '#0b2c80', '#020a26']
]
/** Onde cada cor entra (a faixa clara fica fina, logo abaixo da crista: luz atravessando o lábio). */
const TONE_AT = [0, 0.04, 0.13, 0.34, 0.85]
/** Onde fica o pico de cada camada (fração da largura) e quanto ele se destaca. */
const PEAKS = [
  { center: 0.74, base: 0.4, width: 0.24 },
  { center: 0.24, base: 0.42, width: 0.26 },
  { center: 0.46, base: 0.42, width: 0.25 }
]

export interface Waves {
  layers: WaveLayer[]
  /** Textura da face (null sem contexto 2D: a onda fica lisa). */
  face: CanvasPattern | null
}

export interface WaveLayer {
  from: number
  to: number
  peak: number
  /** Formato da crista (0–1) em cada ponto. */
  shape: Float32Array
  /** Topo da onda no quadro atual. */
  ys: Float32Array
  phase: number
  fill: CanvasGradient
  /** Quanto o raio acende a camada. */
  depth: number
  front: boolean
}

function makeShape(r: () => number, i: number, spread: number): Float32Array {
  const shape = new Float32Array(STEPS + 1)
  const { center, base, width } = PEAKS[i]
  const f1 = 2 + r() * 2
  const p1 = r() * 6
  for (let s = 0; s <= STEPS; s++) {
    const u = s / STEPS
    const hump = Math.exp(-(((u - center) / (width * spread)) ** 2))
    shape[s] = base + (1 - base) * hump + 0.05 * Math.sin(u * f1 * Math.PI * 2 + p1)
  }
  return shape
}

/** Riscos curtos de água subindo, soltos pelo ladrilho (os que passam da borda repetem do outro lado). */
function paintFace(g: CanvasRenderingContext2D, r: () => number): void {
  g.lineCap = 'round'
  g.strokeStyle = 'rgba(205,230,255,.55)'
  for (let i = 0; i < 26; i++) {
    const x = r() * FACE_W
    const y = r() * FACE_H
    const len = 24 + r() * 70
    const bend = (r() - 0.5) * 16
    g.lineWidth = 0.8 + r() * 1.8
    g.globalAlpha = 0.35 + r() * 0.65
    for (const dy of [0, -FACE_H]) {
      g.beginPath()
      g.moveTo(x, y + dy)
      g.quadraticCurveTo(x + bend, y + dy + len * 0.5, x, y + dy + len)
      g.stroke()
    }
  }
  g.globalAlpha = 1
}

export function makeWaves(st: TideStage, r: () => number, c0: CanvasRenderingContext2D): Waves {
  const tile = makeSprite(0, 0, FACE_W, FACE_H, 1, (g) => paintFace(g, r))
  const face = tile.canvas ? c0.createPattern(tile.canvas, 'repeat') : null
  // Em tela em pé o pico alarga (senão vira uma montanha pontuda).
  const spread = Math.max(1, (1.2 * st.h) / st.w)
  return { layers: makeLayers(r, c0, spread), face }
}

function makeLayers(r: () => number, c0: CanvasRenderingContext2D, spread: number): WaveLayer[] {
  return WAVE_LAYERS.map((def, i) => {
    const fill = c0.createLinearGradient(0, 0, 0, 1)
    const tone = TONES[i]
    tone.forEach((color, k) => fill.addColorStop(TONE_AT[k], color))
    return {
      ...def,
      shape: makeShape(r, i, spread),
      ys: new Float32Array(STEPS + 1),
      phase: r() * 6,
      fill,
      depth: 0.4 + i * 0.3,
      front: i === WAVE_LAYERS.length - 1
    }
  })
}

const xAt = (st: TideStage, i: number): number => -st.w * 0.06 + (i / STEPS) * st.w * 1.12

/** Calcula o topo da camada no instante `t`; devolve a altura do pico. */
function updateLayer(st: TideStage, layer: WaveLayer, t: number): number {
  const H = layer.peak * st.h * easeInOut(prog(t, layer.from, layer.to))
  const roll = (3 + (H / st.h) * 9) * st.unit
  for (let i = 0; i <= STEPS; i++) {
    const swell = Math.sin(i * 0.55 + t * 0.005 + layer.phase) * roll
    layer.ys[i] = st.horizon - H * layer.shape[i] + swell
  }
  return H
}

function crestTop(ys: Float32Array): number {
  let top = ys[0]
  for (let i = 1; i < ys.length; i++) if (ys[i] < top) top = ys[i]
  return top
}

/** Crista suavizada; `join` continua o caminho atual em vez de abrir outro. */
function traceCrest(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  ys: Float32Array,
  join = false
): void {
  if (join) ctx.lineTo(xAt(st, 0), ys[0])
  else ctx.moveTo(xAt(st, 0), ys[0])
  for (let i = 1; i < STEPS; i++) {
    const mx = (xAt(st, i) + xAt(st, i + 1)) / 2
    ctx.quadraticCurveTo(xAt(st, i), ys[i], mx, (ys[i] + ys[i + 1]) / 2)
  }
  ctx.lineTo(xAt(st, STEPS), ys[STEPS])
}

function tracePath(ctx: CanvasRenderingContext2D, st: TideStage, ys: Float32Array): void {
  ctx.beginPath()
  ctx.moveTo(xAt(st, 0), st.h + 4)
  traceCrest(ctx, st, ys, true)
  ctx.lineTo(xAt(st, STEPS), st.h + 4)
  ctx.closePath()
}

/** Água subindo pela face: o ladrilho de riscos corre para cima, recortado na onda. */
function drawFaceTexture(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  face: CanvasPattern,
  layer: WaveLayer,
  top: number,
  t: number,
  k: number
): void {
  ctx.save()
  ctx.clip()
  ctx.translate(layer.phase * 40, -((t * 0.16 * layer.depth) % FACE_H))
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = 0.34 * layer.depth * k
  ctx.fillStyle = face
  ctx.fillRect(-layer.phase * 40, top - FACE_H, st.w + FACE_W, st.h - top + FACE_H * 3)
  ctx.restore()
}

function drawBody(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  waves: Waves,
  layer: WaveLayer,
  t: number,
  flash: number,
  k: number
): void {
  const top = crestTop(layer.ys)
  tracePath(ctx, st, layer.ys)
  ctx.save()
  ctx.translate(0, top)
  ctx.scale(1, Math.max(1, st.h - top))
  ctx.globalAlpha = k
  ctx.fillStyle = layer.fill
  ctx.fill()
  ctx.restore()
  if (waves.face && layer.depth > 0.5) drawFaceTexture(ctx, st, waves.face, layer, top, t, k)
  if (flash > 0) {
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = 0.32 * flash * layer.depth * k
    ctx.fillStyle = LIT
    ctx.fill()
    ctx.globalCompositeOperation = 'source-over'
  }
  ctx.globalAlpha = 1
}

/** Riscos de água correndo pela face da onda (a massa subindo para a crista). */
function drawFace(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  layer: WaveLayer,
  H: number,
  t: number,
  k: number
): void {
  ctx.beginPath()
  for (let i = 1; i < STEPS; i += 2) {
    const x = xAt(st, i)
    const y = layer.ys[i] + 8 * st.unit
    const run = H * layer.shape[i] * (0.25 + 0.2 * Math.sin(i * 2.1 + layer.phase))
    const lean = Math.sin(t * 0.003 + i) * 14 * st.unit
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + lean, y + run * 0.5, x + lean * 0.4, y + run)
  }
  ctx.strokeStyle = '#d6ebff'
  ctx.lineWidth = 1.4 * st.unit
  ctx.globalAlpha = (layer.front ? 0.2 : 0.12) * k
  ctx.stroke()
  ctx.globalAlpha = 1
}

/** Espuma na crista e o spray que o vento arranca dela. */
function drawCrest(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  layer: WaveLayer,
  H: number,
  t: number,
  k: number
): void {
  const tall = H / st.h
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  traceCrest(ctx, st, layer.ys)
  ctx.strokeStyle = '#ffffff'
  ctx.globalAlpha = 0.3 * k
  ctx.lineWidth = (6 + tall * (layer.front ? 40 : 18)) * st.unit
  ctx.stroke()
  ctx.globalAlpha = 0.95 * k
  ctx.lineWidth = (2 + tall * (layer.front ? 9 : 3)) * st.unit
  ctx.stroke()
  ctx.beginPath()
  for (let i = 1; i < STEPS; i += 2) {
    const len =
      (18 + tall * 150) * st.unit * (0.5 + 0.5 * Math.sin(t * 0.008 + i * 1.3)) * layer.shape[i]
    const x = xAt(st, i)
    const y = layer.ys[i]
    ctx.moveTo(x, y - 2 * st.unit)
    ctx.lineTo(x - len * 0.55, y - len)
  }
  ctx.globalAlpha = 0.3 * k
  ctx.lineWidth = 1.5 * st.unit
  ctx.stroke()
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 1; i < STEPS; i += 3) {
    const mist = (24 + tall * 70) * st.unit * layer.shape[i]
    drawGlow(ctx, '#dbeafe', xAt(st, i), layer.ys[i] - mist * 0.3, mist, 0.16 * k)
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** Brilho por dentro da onda, logo abaixo da crista. */
function drawInnerGlow(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  layer: WaveLayer,
  H: number,
  k: number
): void {
  const r = (50 + (H / st.h) * 120) * st.unit
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 2; i < STEPS; i += 5) {
    drawGlow(ctx, CREST_GLOW, xAt(st, i), layer.ys[i] + r * 0.7, r, 0.2 * k * layer.shape[i])
  }
  ctx.globalCompositeOperation = 'source-over'
}

/** O leviatã dentro da onda da frente: só aparece de verdade quando o raio acende a água. */
function drawBeastInWave(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  layer: WaveLayer,
  lev: Leviathan,
  t: number,
  flash: number,
  k: number
): void {
  const show = prog(t, 900, 1150) * k
  if (show <= 0) return
  const top = crestTop(layer.ys)
  const len = Math.max(st.w * 0.62, st.h * 0.55)
  const x = st.w * (0.7 - prog(t, 900, CRASH_FULL) * 0.25)
  const y = top + (st.horizon - top) * 0.62
  tracePath(ctx, st, layer.ys)
  ctx.save()
  ctx.clip()
  drawLeviathan(ctx, lev, x, y, len, show * (0.16 + 0.7 * flash), show * (0.4 + 0.6 * flash), t)
  ctx.restore()
}

export function drawWaves(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  waves: Waves,
  lev: Leviathan,
  t: number,
  flash: number,
  k: number
): void {
  for (const layer of waves.layers) {
    if (t < layer.from) continue
    const H = updateLayer(st, layer, t)
    drawBody(ctx, st, waves, layer, t, flash, k)
    drawInnerGlow(ctx, st, layer, H, k)
    if (layer.front) drawBeastInWave(ctx, st, layer, lev, t, flash, k)
    drawFace(ctx, st, layer, H, t, k)
    drawCrest(ctx, st, layer, H, t, k)
  }
}
