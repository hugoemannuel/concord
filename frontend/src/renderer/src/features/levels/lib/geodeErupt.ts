import type { GeodeArt } from './geodeArt'
import { strokeBolt, traceBolt } from './geodeBolt'
import type { GeodeStage } from './geodeStage'
import { ARCS_FROM, ARCS_TO, eruptGrow, ERUPT_WAVES } from './geodeTimeline'
import { drawGlow, prog, window4 } from './sceneKit'

/**
 * Ato 3 do marco 50: no fundo do geodo os cristais explodem do chão e das
 * paredes em três levas (a primeira longe e pequena, a última enorme e perto
 * da câmera), cada um com um clarão na base, lascas voando e relâmpagos
 * pulando entre as pontas.
 */

/** Por leva: quantos, altura da base (fração da tela), escala e espalhamento. */
const WAVES = [
  { n: 4, y: 0.7, scale: 0.42, spread: 0.85, tilt: 0.35 },
  { n: 4, y: 0.84, scale: 0.75, spread: 1.05, tilt: 0.55 },
  { n: 4, y: 1.06, scale: 1.2, spread: 1.25, tilt: 0.75 }
] as const
const CHIP_LIFE = 650
/** Campos de cada cristal: x, y, ângulo, escala, quando nasce, peça. */
const F = 6

export interface Eruption {
  /** Cristais (F campos cada), em ordem de desenho (do fundo para a frente). */
  crystals: Float32Array
  /** Lascas: x, y, vx, vy, giro, quando saem, tamanho. */
  chips: Float32Array
  /** Pares de cristais vizinhos ligados pelos relâmpagos. */
  pairs: Int16Array
}

/** Liga cada cristal ao vizinho da mesma leva (pela posição na tela). */
function neighborPairs(c: Float32Array): Int16Array {
  const out: number[] = []
  let start = 0
  for (const w of WAVES) {
    const idx = Array.from({ length: w.n }, (_, i) => start + i).sort((a, b) => c[a * F] - c[b * F])
    for (let i = 0; i < idx.length - 1; i++) out.push(idx[i], idx[i + 1])
    start += w.n
  }
  return Int16Array.from(out)
}

function placeWave(out: number[], st: GeodeStage, k: number, r: () => number): void {
  const w = WAVES[k]
  for (let i = 0; i < w.n; i++) {
    // Espalha pelos lados (o meio fica livre para o colosso), alternando.
    const side = i % 2 ? 1 : -1
    const off = ((Math.floor(i / 2) + 0.5 + r() * 0.4) / Math.ceil(w.n / 2)) * w.spread * 0.5
    const x = st.cx + side * (0.08 + off) * st.w
    const ang = ((x - st.cx) / (st.w * 0.5)) * w.tilt + (r() - 0.5) * 0.25
    const at = ERUPT_WAVES[k] + i * 28 + r() * 30
    out.push(x, st.h * w.y + (r() - 0.5) * st.h * 0.03, ang, w.scale * (0.85 + r() * 0.3), at, i % 3)
  }
}

export function makeEruption(st: GeodeStage, nChips: number, r: () => number): Eruption {
  const list: number[] = []
  for (let k = 0; k < WAVES.length; k++) placeWave(list, st, k, r)
  const crystals = Float32Array.from(list)
  const count = list.length / F
  const chips = new Float32Array(nChips * 7)
  for (let i = 0; i < nChips; i++) {
    const c = (i * 5) % count
    const a = crystals[c * F + 2] + (r() - 0.5) * 2.2
    const v = (0.5 + r() * 0.8) * st.unit * (0.6 + crystals[c * F + 3])
    chips.set(
      [
        crystals[c * F],
        crystals[c * F + 1],
        Math.sin(a) * v,
        -Math.cos(a) * v,
        (r() - 0.5) * 0.03,
        crystals[c * F + 4],
        (5 + r() * 8) * st.unit * (0.6 + crystals[c * F + 3])
      ],
      i * 7
    )
  }
  return { crystals, chips, pairs: neighborPairs(crystals) }
}

/** Onde está a ponta do cristal `i` agora (escreve em `out`). */
function tipOf(e: Eruption, art: GeodeArt, i: number, t: number, out: { x: number; y: number }): number {
  const c = e.crystals
  const g = eruptGrow(t, c[i * F + 4])
  const len = art.clusterSize * 1.15 * c[i * F + 3] * g
  out.x = c[i * F] + Math.sin(c[i * F + 2]) * len
  out.y = c[i * F + 1] - Math.cos(c[i * F + 2]) * len
  return g
}

function drawCrystals(ctx: CanvasRenderingContext2D, art: GeodeArt, e: Eruption, t: number): void {
  const c = e.crystals
  for (let i = 0; i < c.length; i += F) {
    const g = eruptGrow(t, c[i + 4])
    if (g <= 0) continue
    const sp = art.clusters[c[i + 5]]
    const s = c[i + 3]
    // Clarão e poeira na base quando nasce.
    const burst = 1 - prog(t, c[i + 4], c[i + 4] + 380)
    ctx.globalCompositeOperation = 'lighter'
    drawGlow(ctx, '#e879f9', c[i], c[i + 1], art.clusterSize * s * (0.5 + burst), 0.8 * burst)
    ctx.globalCompositeOperation = 'source-over'
    ctx.save()
    ctx.translate(c[i], c[i + 1])
    ctx.rotate(c[i + 2])
    ctx.scale(s * (0.55 + 0.45 * Math.min(1, g)), s * g)
    ctx.globalAlpha = 1
    if (sp.canvas) ctx.drawImage(sp.canvas, sp.x, sp.y, sp.w, sp.h)
    ctx.restore()
  }
}

function drawChips(ctx: CanvasRenderingContext2D, st: GeodeStage, e: Eruption, t: number): void {
  const p = e.chips
  ctx.strokeStyle = '#fdf4ff'
  ctx.lineWidth = 1
  for (let i = 0; i < p.length; i += 7) {
    const lt = t - p[i + 5]
    if (lt <= 0 || lt >= CHIP_LIFE) continue
    const x = p[i] + p[i + 2] * lt
    const y = p[i + 1] + p[i + 3] * lt + 0.0012 * lt * lt * st.unit
    const s = p[i + 6]
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(p[i + 4] * lt + i)
    ctx.globalAlpha = 1 - prog(lt, CHIP_LIFE * 0.6, CHIP_LIFE)
    ctx.fillStyle = i % 3 ? '#c084fc' : '#f0abfc'
    ctx.beginPath()
    ctx.moveTo(0, -s)
    ctx.lineTo(s * 0.4, 0)
    ctx.lineTo(0, s * 0.7)
    ctx.lineTo(-s * 0.35, 0)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.restore()
  }
  ctx.globalAlpha = 1
}

const A = { x: 0, y: 0 }
const B = { x: 0, y: 0 }

/** Relâmpagos entre pontas vizinhas que já nasceram (piscam e trocam de forma). */
function drawArcs(ctx: CanvasRenderingContext2D, st: GeodeStage, art: GeodeArt, e: Eruption, t: number): void {
  const k = window4(t, ARCS_FROM, ARCS_FROM + 60, ARCS_TO - 200, ARCS_TO)
  if (k <= 0) return
  const slot = Math.floor(t / 55)
  const p = e.pairs
  for (let q = 0; q < p.length; q += 2) {
    if ((q / 2 + slot) % 3 === 0) continue
    if (tipOf(e, art, p[q], t, A) < 0.9 || tipOf(e, art, p[q + 1], t, B) < 0.9) continue
    if (Math.abs(A.x - B.x) > st.w * 0.32) continue
    ctx.beginPath()
    traceBolt(ctx, A.x, A.y, B.x, B.y, slot * 31 + q, 16, 0.12)
    strokeBolt(ctx, 1.8 * st.unit, k * (0.6 + 0.4 * ((slot + q) % 2)))
    ctx.globalCompositeOperation = 'lighter'
    drawGlow(ctx, '#f5d0fe', A.x, A.y, 26 * st.unit, k)
    ctx.globalCompositeOperation = 'source-over'
  }
}

/** Até onde vai cada parte da erupção: só os de trás (antes do colosso) ou os da frente. */
export function drawEruption(
  ctx: CanvasRenderingContext2D,
  st: GeodeStage,
  art: GeodeArt,
  e: Eruption,
  t: number
): void {
  if (t < ERUPT_WAVES[0]) return
  drawCrystals(ctx, art, e, t)
  drawArcs(ctx, st, art, e, t)
  drawChips(ctx, st, e, t)
}
