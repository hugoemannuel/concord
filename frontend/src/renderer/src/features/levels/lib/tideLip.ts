import { drawGlow, prog } from './sceneKit'
import { stamp, type Sprite } from './sceneSprite'
import type { TideStage } from './tideStage'

/**
 * A crista da onda do marco 40 quebrando: o lábio fino e translúcido
 * projetado para a frente, a sombra do começo do tubo embaixo dele com a água
 * caindo do lábio, e a espuma em tufos, em camadas, soprada para trás pelo
 * vento. Tamanhos e giros de cada tufo sorteados uma vez (arrays fixos).
 */

const FOAM_LAYERS = 3

export interface Crest {
  /** x de cada ponto da crista. */
  xs: Float32Array
  /** Quanto o lábio já quebrou em cada ponto (0 = ombro liso, 1 = tubo). */
  lip: Float32Array
  /** Tufos por camada e meio ponto: [tamanho, deslocamento, achatamento, altura]… */
  tufts: Float32Array
  /** Tufo de espuma pré-desenhado (o mesmo dos blocos do impacto). */
  clump: Sprite
}

const smooth = (a: number, b: number, x: number): number => {
  const k = prog(x, a, b)
  return k * k * (3 - 2 * k)
}

export function makeCrest(xs: Float32Array, peakU: number, clump: Sprite, r: () => number): Crest {
  const n = xs.length
  const lip = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1)
    lip[i] = smooth(peakU, peakU + 0.16, u) * (1 - smooth(0.88, 1.06, u))
  }
  // Muitos tufos pequenos e alguns enormes, fora do compasso e de formatos diferentes.
  const tufts = new Float32Array(n * 2 * FOAM_LAYERS * 4)
  for (let i = 0; i < tufts.length; i += 4) {
    tufts[i] = 0.25 + 1.9 * r() ** 2.2
    tufts[i + 1] = r() - 0.5
    tufts[i + 2] = 0.55 + r() * 0.75
    tufts[i + 3] = r() - 0.5
  }
  return { xs, lip, tufts, clump }
}

function traceLine(
  ctx: CanvasRenderingContext2D,
  xs: Float32Array,
  ys: Float32Array,
  dy: number,
  k: Float32Array | null
): void {
  for (let i = 0; i < xs.length; i++) {
    const y = ys[i] + dy * (k ? k[i] : 1)
    if (i === 0) ctx.moveTo(xs[i], y)
    else ctx.lineTo(xs[i], y)
  }
}

/** Faixa entre `a` e `b` abaixo da crista, só onde o lábio quebrou. */
function traceBand(
  ctx: CanvasRenderingContext2D,
  crest: Crest,
  ys: Float32Array,
  a: number,
  b: number
): void {
  ctx.beginPath()
  traceLine(ctx, crest.xs, ys, a, crest.lip)
  for (let i = crest.xs.length - 1; i >= 0; i--) ctx.lineTo(crest.xs[i], ys[i] + b * crest.lip[i])
  ctx.closePath()
}

/** Borrifo fino soprado para trás e para cima, com gotinhas na ponta. */
function drawSpray(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  crest: Crest,
  ys: Float32Array,
  shape: Float32Array,
  tall: number,
  t: number,
  k: number
): void {
  ctx.beginPath()
  for (let i = 0; i < crest.xs.length; i++) {
    const kick = 0.5 + 0.5 * Math.sin(t * 0.009 + i * 2.3)
    const len = (10 + tall * 90) * st.unit * shape[i] * (0.4 + crest.tufts[i * 4])
    const x = crest.xs[i] - len * 0.7 * kick
    const y = ys[i] - len * kick
    ctx.moveTo(crest.xs[i], ys[i])
    ctx.quadraticCurveTo(crest.xs[i] - len * 0.15, ys[i] - len * 0.6 * kick, x, y)
    ctx.moveTo(x + 1.6 * st.unit, y)
    ctx.arc(x, y, 1.6 * st.unit, 0, Math.PI * 2)
  }
  ctx.strokeStyle = '#eef6ff'
  ctx.lineWidth = 1 * st.unit
  ctx.globalAlpha = 0.4 * k
  ctx.stroke()
}

/** Lábio e começo do tubo (só onde a onda já quebrou). */
export function drawLip(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  crest: Crest,
  ys: Float32Array,
  H: number,
  t: number,
  k: number
): void {
  const tall = H / st.h
  if (tall < 0.12) return
  const lipH = H * 0.06
  const cavH = H * 0.14
  // A boca do tubo: mais escura colada no lábio, clareando para a face.
  ctx.fillStyle = '#010a26'
  traceBand(ctx, crest, ys, lipH, lipH + cavH)
  ctx.globalAlpha = 0.55 * k
  ctx.fill()
  traceBand(ctx, crest, ys, lipH, lipH + cavH * 0.5)
  ctx.globalAlpha = 0.5 * k
  ctx.fill()
  // O lábio: água fina e clara, projetada para a frente.
  traceBand(ctx, crest, ys, 0, lipH)
  ctx.globalAlpha = 0.5 * k
  ctx.fillStyle = '#a5f3fc'
  ctx.fill()
  // Água despencando do lábio para dentro do tubo.
  ctx.beginPath()
  for (let i = 1; i < crest.xs.length; i += 2) {
    if (crest.lip[i] < 0.2) continue
    const y = ys[i] + lipH * crest.lip[i]
    const fall = cavH * crest.lip[i] * (0.5 + 0.4 * Math.sin(t * 0.02 + i))
    ctx.moveTo(crest.xs[i], y)
    ctx.lineTo(crest.xs[i] + 4 * st.unit, y + fall)
  }
  ctx.strokeStyle = '#e0f2fe'
  ctx.lineWidth = 1.4 * st.unit
  ctx.globalAlpha = 0.35 * k
  ctx.stroke()
  // Espuma pendurada na ponta do lábio.
  for (let i = 0; i < crest.xs.length; i += 2) {
    if (crest.lip[i] < 0.2) continue
    const size = (5 + tall * 12) * st.unit * (0.5 + crest.tufts[i * 4] * 0.5)
    stamp(ctx, crest.clump, crest.xs[i], ys[i] + lipH * crest.lip[i], i + t * 0.002, size, 0.85 * k)
  }
  ctx.globalAlpha = 1
}

/**
 * Espuma da crista em tufos: a camada de baixo colada na crista, as de cima
 * sopradas para trás e para cima pelo vento, cada vez mais ralas. Nas ondas
 * de trás (`full` falso) só a primeira camada, um tufo sim, outro não.
 */
export function drawFoamCrest(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  crest: Crest,
  ys: Float32Array,
  shape: Float32Array,
  H: number,
  t: number,
  k: number,
  full: boolean
): void {
  const tall = H / st.h
  const n = crest.xs.length
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#ffffff'
  // Corpo contínuo da espuma (macio) e a linha viva da crista.
  ctx.beginPath()
  traceLine(ctx, crest.xs, ys, 0, null)
  ctx.globalAlpha = 0.35 * k
  ctx.lineWidth = (10 + tall * 34) * st.unit
  ctx.stroke()
  ctx.globalAlpha = 0.9 * k
  ctx.lineWidth = (2 + tall * 5) * st.unit
  ctx.stroke()
  const blow = (8 + tall * 26) * st.unit
  const layers = full ? FOAM_LAYERS : 1
  const slots = (n - 1) * 2
  for (let layer = layers - 1; layer >= 0; layer--) {
    const alpha = (layer === 0 ? 0.95 : layer === 1 ? 0.6 : 0.3) * k
    const drift = Math.sin(t * 0.004 + layer) * 4 * st.unit
    for (let j = 0; j < slots; j++) {
      const q = (layer * slots + j) * 4
      const i = j >> 1
      const along = (j & 1) * 0.5 + crest.tufts[q + 1] * 0.5
      const x = crest.xs[i] + (crest.xs[i + 1] - crest.xs[i]) * along - blow * layer * 0.7 + drift
      const crestY = ys[i] + (ys[i + 1] - ys[i]) * along
      const y =
        crestY - blow * layer * (0.7 + crest.tufts[q + 3]) + crest.tufts[q + 3] * 10 * st.unit
      const size = (7 + tall * 24) * st.unit * crest.tufts[q] * (1 - layer * 0.2) * shape[i]
      const squash = crest.tufts[q + 2]
      stamp(ctx, crest.clump, x, y, j * 1.7 + t * 0.002 * (layer + 1), size, alpha, squash)
    }
  }
  drawSpray(ctx, st, crest, ys, shape, tall, t, k)
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 1; i < n; i += 3) {
    const mist = (24 + tall * 80) * st.unit * shape[i]
    drawGlow(ctx, '#dbeafe', crest.xs[i] - mist * 0.3, ys[i] - mist * 0.5, mist, 0.16 * k)
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}
