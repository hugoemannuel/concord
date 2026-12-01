import { prog } from './sceneKit'
import { drawBolts, drawHelix, type Helix } from './voidPlasma'
import { bloom, HOT, ORANGE, PALE, type VoidArt } from './voidArt'
import type { VoidStage } from './voidStage'
import { beamAt, QUASAR_MS } from './voidTimeline'

/**
 * O quasar do marco 80: o feixe que atravessa a tela pelo centro do 80 (o
 * jato do buraco, mais largo e mais forte, com nós de luz correndo para
 * fora) e os arcos partidos da malha estalando de volta no plano da folha.
 */

/** O feixe sai quase na vertical, um pouco inclinado (como os jatos). */
export const BEAM_ROT = -0.13
const KNOTS = 5
const ARCS = 7
/** Achatamento dos arcos no plano da malha (vista de cima, inclinada). */
const FLAT = 0.39

export interface Quasar {
  arcA: Float32Array
  arcL: Float32Array
  arcLag: Float32Array
}

export function makeQuasar(r: () => number): Quasar {
  const arcA = new Float32Array(ARCS)
  const arcL = new Float32Array(ARCS)
  const arcLag = new Float32Array(ARCS)
  for (let i = 0; i < ARCS; i++) {
    arcA[i] = r() * Math.PI * 2
    arcL[i] = Math.PI * (0.18 + r() * 0.32)
    arcLag[i] = i * 85 + r() * 60
  }
  return { arcA, arcL, arcLag }
}

const SHEATH = [PALE, HOT, '#ffffff'] as const
const helix: Helix = { len: 0, width: 0, turns: 3.5, phase: 0, lineWidth: 1 }

/** Bainha de plasma: o jato largo, a hélice enroscada e os relâmpagos, para os dois lados. */
function sheath(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  art: VoidArt,
  t: number,
  beam: number
): void {
  const flicker = 0.9 + 0.1 * Math.sin(t * 0.09)
  helix.len = st.reach * 1.25
  helix.width = st.rs * (0.3 + 0.8 * beam)
  helix.phase = t * 0.025
  helix.lineWidth = (1 + 1.8 * beam) * st.unit
  for (const dir of [0, Math.PI]) {
    ctx.save()
    ctx.translate(st.cx, st.ny)
    ctx.rotate(BEAM_ROT + dir)
    ctx.save()
    ctx.scale(1.2 + 4 * beam, 1.15)
    ctx.globalAlpha = Math.min(1, beam * 1.4) * flicker
    if (art.jet.canvas) ctx.drawImage(art.jet.canvas, art.jet.x, art.jet.y, art.jet.w, art.jet.h)
    ctx.restore()
    drawHelix(ctx, helix, SHEATH, beam)
    drawBolts(ctx, helix.len, st.rs * (1.6 + 2.2 * beam), 3, t + dir * 100, beam)
    ctx.restore()
  }
}

export function drawBeam(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  art: VoidArt,
  t: number,
  alpha: number
): void {
  const beam = beamAt(t) * alpha
  if (beam <= 0.002) return
  const lt = t - QUASAR_MS
  ctx.globalCompositeOperation = 'lighter'
  sheath(ctx, st, art, t, beam)
  // O miolo branco grosso e os nós correndo para fora.
  const s = Math.sin(BEAM_ROT)
  const c = Math.cos(BEAM_ROT)
  const len = st.reach * 1.2
  for (const pass of [0, 1, 2]) {
    ctx.globalAlpha = beam * (pass === 2 ? 1 : pass ? 0.5 : 0.2)
    ctx.strokeStyle = pass === 2 ? '#ffffff' : pass ? HOT : PALE
    ctx.lineWidth = (4 + 14 * beam) * st.unit * (pass === 2 ? 1 : pass ? 2 : 5)
    ctx.beginPath()
    ctx.moveTo(st.cx - s * len, st.ny + c * len)
    ctx.lineTo(st.cx + s * len, st.ny - c * len)
    ctx.stroke()
  }
  for (let k = 0; k < KNOTS * 2; k++) {
    const d = ((lt * 0.0016 + k / KNOTS / 2) % 1) ** 1.3 * len * (k % 2 ? 1 : -1)
    bloom(
      ctx,
      k % 3 ? art.hot : art.pale,
      st.cx - s * d,
      st.ny + c * d,
      st.rs * (0.8 + 1.4 * beam),
      beam
    )
  }
  bloom(ctx, art.hot, st.cx, st.ny, st.rs * (2 + 5 * beam), 0.8 * beam)
  bloom(ctx, art.white, st.cx, st.ny, st.rs * (0.8 + 1.8 * beam), beam)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** Arcos partidos no plano da malha, acompanhando a frente da onda. */
export function drawSnap(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  q: Quasar,
  t: number,
  alpha: number
): void {
  const lt0 = t - QUASAR_MS
  if (lt0 < 0 || lt0 > 1700 || alpha <= 0.002) return
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  for (let i = 0; i < ARCS; i++) {
    const lt = lt0 - q.arcLag[i]
    if (lt <= 0) continue
    const rad = lt * 0.018 * st.grid * 1.1 + st.rs
    const k = 1 - prog(lt, 0, 1100)
    ctx.strokeStyle = i % 2 ? PALE : i % 3 === 0 ? HOT : ORANGE
    for (const pass of [0, 1]) {
      ctx.globalAlpha = alpha * k * k * (pass ? 1 : 0.25)
      ctx.lineWidth = (1.5 + 7 * k) * st.unit * (pass ? 1 : 4)
      ctx.beginPath()
      ctx.ellipse(st.cx, st.ny + rad * 0.05, rad, rad * FLAT, 0, q.arcA[i], q.arcA[i] + q.arcL[i])
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
