import { drawGlow, easeInOut, prog } from './sceneKit'
import type { Sprite } from './sceneSprite'
import { drawLeviathan, type Leviathan } from './tideLeviathan'
import { drawFoamCrest, drawLip, makeCrest, type Crest } from './tideLip'
import type { TideStage } from './tideStage'
import { TUBE_FROM, WAVE_LAYERS } from './tideTimeline'

/**
 * A onda do marco 40: três paredes de água sobem do horizonte (as de trás
 * mais escuras e baixas, a da frente chega no topo da tela). Corpo escuro e
 * translúcido com a luz ciano atravessando a crista, veios de espuma correndo
 * pela face, brilho por dentro, o clarão dos raios, o leviatã atrás de um véu
 * de água e, na da frente, o lábio quebrando e a espuma em camadas (tideLip).
 * Perfis e degradês montados uma vez; por quadro só se recalcula a altura de
 * cada ponto num array já alocado.
 */

const STEPS = 40
const LIT = '#fff1d6'
const CREST_GLOW = '#7dd3fc'

/** Paradas do degradê (crista → pé da tela), de trás para a frente. */
const TONES = [
  ['#5a86d0', '#2a55ab', '#102a6c', '#061641', '#020a22'],
  ['#a5e4ff', '#3f8be8', '#123690', '#05164a', '#020a22'],
  ['#e8fffd', '#7fdcff', '#1f63d0', '#08236b', '#010820']
]
/** Onde cada cor entra (a faixa clara fica fina, logo abaixo da crista: luz atravessando o lábio). */
const TONE_AT = [0, 0.035, 0.12, 0.32, 0.8]
/** Onde fica o pico de cada camada (fração da largura) e quanto ele se destaca. */
const PEAKS = [
  { center: 0.74, base: 0.4, width: 0.24 },
  { center: 0.24, base: 0.42, width: 0.26 },
  { center: 0.42, base: 0.42, width: 0.25 }
]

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

export interface Waves {
  layers: WaveLayer[]
  /** Veios de espuma na face (null sem contexto 2D: a onda fica lisa). */
  veins: CanvasPattern | null
  crest: Crest
}

/** Ganchos da cena: o que entra entre as camadas (farol) e na face da onda da frente (veleiro). */
export interface WaveHooks {
  beforeFront: (ctx: CanvasRenderingContext2D, t: number, k: number) => void
  onFront: (ctx: CanvasRenderingContext2D, layer: WaveLayer, t: number, k: number) => void
}

export const xAt = (st: TideStage, i: number): number => -st.w * 0.06 + (i / STEPS) * st.w * 1.12

/** Altura da crista da camada no ponto mais perto da fração `u` da largura. */
export const crestAt = (layer: WaveLayer, u: number): number =>
  layer.ys[Math.round(Math.min(1, Math.max(0, u)) * STEPS)]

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

function makeLayers(r: () => number, c0: CanvasRenderingContext2D, spread: number): WaveLayer[] {
  return WAVE_LAYERS.map((def, i) => {
    const fill = c0.createLinearGradient(0, 0, 0, 1)
    TONES[i].forEach((color, k) => fill.addColorStop(TONE_AT[k], color))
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

export function makeWaves(
  st: TideStage,
  r: () => number,
  c0: CanvasRenderingContext2D,
  caustic: HTMLCanvasElement | null,
  clump: Sprite
): Waves {
  // Em tela em pé o pico alarga (senão vira uma montanha pontuda).
  const spread = Math.max(1, (1.2 * st.h) / st.w)
  const xs = new Float32Array(STEPS + 1)
  for (let i = 0; i <= STEPS; i++) xs[i] = xAt(st, i)
  return {
    layers: makeLayers(r, c0, spread),
    veins: caustic ? c0.createPattern(caustic, 'repeat') : null,
    crest: makeCrest(xs, PEAKS[2].center, clump, r)
  }
}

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

function tracePath(ctx: CanvasRenderingContext2D, st: TideStage, ys: Float32Array): void {
  ctx.beginPath()
  ctx.moveTo(xAt(st, 0), st.h + 4)
  ctx.lineTo(xAt(st, 0), ys[0])
  for (let i = 1; i < STEPS; i++) {
    const mx = (xAt(st, i) + xAt(st, i + 1)) / 2
    ctx.quadraticCurveTo(xAt(st, i), ys[i], mx, (ys[i] + ys[i + 1]) / 2)
  }
  ctx.lineTo(xAt(st, STEPS), ys[STEPS])
  ctx.lineTo(xAt(st, STEPS), st.h + 4)
  ctx.closePath()
}

/** Pinta o caminho atual com o degradê da camada, esticado da crista até o pé da tela. */
function fillTone(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  layer: WaveLayer,
  top: number,
  alpha: number
): void {
  ctx.save()
  ctx.translate(0, top)
  ctx.scale(1, Math.max(1, st.h - top))
  ctx.globalAlpha = alpha
  ctx.fillStyle = layer.fill
  ctx.fill()
  ctx.restore()
}

/** Veios de espuma subindo pela face (a trama das cáusticas esticada na vertical). */
function drawVeins(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  veins: CanvasPattern,
  layer: WaveLayer,
  top: number,
  t: number,
  k: number
): void {
  ctx.save()
  ctx.clip()
  ctx.scale(0.8 * st.unit, 1.7 * st.unit)
  ctx.translate(layer.phase * 30, -((t * 0.08 * layer.depth) % 220) + top / (1.7 * st.unit))
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = 0.1 * layer.depth * k
  ctx.fillStyle = veins
  ctx.fillRect(-layer.phase * 30, -220, st.w / (0.8 * st.unit) + 220, st.h / (1.7 * st.unit) + 440)
  ctx.restore()
}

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

/**
 * O leviatã dentro da onda da frente, atrás de um véu de água (a própria
 * camada por cima, meio transparente): só aparece de verdade no relâmpago.
 */
function drawBeastInWave(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  layer: WaveLayer,
  lev: Leviathan,
  top: number,
  t: number,
  flash: number,
  k: number
): void {
  const show = prog(t, 880, 1100) * k
  if (show <= 0) return
  const len = Math.max(st.w * 0.72, st.h * 0.62)
  const x = st.w * (0.62 - prog(t, 880, TUBE_FROM) * 0.2)
  const y = top + (st.horizon - top) * 0.62
  ctx.save()
  ctx.clip()
  drawLeviathan(ctx, lev, x, y, len, show * (0.3 + 0.7 * flash), show * (0.45 + 0.55 * flash), t)
  ctx.restore()
  // O leviatã desenhou caminhos próprios: volta para o contorno da onda.
  tracePath(ctx, st, layer.ys)
  fillTone(ctx, st, layer, top, 0.42 * (1 - flash) * k)
}

export function drawWaves(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  waves: Waves,
  lev: Leviathan,
  hooks: WaveHooks,
  t: number,
  flash: number,
  k: number
): void {
  for (const layer of waves.layers) {
    if (layer.front) hooks.beforeFront(ctx, t, k)
    if (t < layer.from) continue
    const H = updateLayer(st, layer, t)
    const top = crestTop(layer.ys)
    tracePath(ctx, st, layer.ys)
    fillTone(ctx, st, layer, top, k)
    if (layer.front) drawBeastInWave(ctx, st, layer, lev, top, t, flash, k)
    if (waves.veins && layer.depth > 0.5) drawVeins(ctx, st, waves.veins, layer, top, t, k)
    if (flash > 0) {
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = 0.28 * flash * layer.depth * k
      ctx.fillStyle = LIT
      ctx.fill()
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
    }
    drawInnerGlow(ctx, st, layer, H, k)
    if (layer.front) {
      drawLip(ctx, st, waves.crest, layer.ys, H, t, k)
      hooks.onFront(ctx, layer, t, k)
    }
    drawFoamCrest(ctx, st, waves.crest, layer.ys, layer.shape, H, t, k, layer.front)
  }
}
