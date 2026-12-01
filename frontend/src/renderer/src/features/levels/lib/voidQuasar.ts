import { drawGlow, prog } from './sceneKit'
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
const ARCS = 2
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
    arcL[i] = Math.PI * (0.22 + r() * 0.3)
    arcLag[i] = i * 160 + r() * 60
  }
  return { arcA, arcL, arcLag }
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
  const flicker = 0.9 + 0.1 * Math.sin(t * 0.09)
  for (const dir of [0, Math.PI]) {
    ctx.save()
    ctx.translate(st.cx, st.ny)
    ctx.rotate(BEAM_ROT + dir)
    ctx.scale(0.7 + 2.6 * beam, 1.15)
    ctx.globalAlpha = Math.min(1, beam * 1.3) * flicker
    if (art.jet.canvas) ctx.drawImage(art.jet.canvas, art.jet.x, art.jet.y, art.jet.w, art.jet.h)
    ctx.restore()
  }
  // O núcleo branco e os nós correndo para fora.
  const s = Math.sin(BEAM_ROT)
  const c = Math.cos(BEAM_ROT)
  const len = st.reach * 1.2
  for (const pass of [0, 1]) {
    ctx.globalAlpha = beam * (pass ? 1 : 0.35)
    ctx.strokeStyle = pass ? '#ffffff' : PALE
    ctx.lineWidth = (1.5 + 5 * beam) * st.unit * (pass ? 1 : 4)
    ctx.beginPath()
    ctx.moveTo(st.cx - s * len, st.ny + c * len)
    ctx.lineTo(st.cx + s * len, st.ny - c * len)
    ctx.stroke()
  }
  for (let k = 0; k < KNOTS * 2; k++) {
    const d = ((lt * 0.0016 + k / KNOTS / 2) % 1) ** 1.3 * len * (k % 2 ? 1 : -1)
    drawGlow(
      ctx,
      k % 3 ? HOT : PALE,
      st.cx - s * d,
      st.ny + c * d,
      st.rs * (0.6 + 0.8 * beam),
      beam * 0.8
    )
  }
  bloom(ctx, art.hot, st.cx, st.ny, st.rs * (1.5 + 3.5 * beam), 0.8 * beam)
  bloom(ctx, art.white, st.cx, st.ny, st.rs * (0.6 + 1.2 * beam), beam)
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
  if (lt0 < 0 || lt0 > 1400 || alpha <= 0.002) return
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  for (let i = 0; i < ARCS; i++) {
    const lt = lt0 - q.arcLag[i]
    if (lt <= 0) continue
    const rad = lt * 0.016 * st.grid * 1.05
    const k = 1 - prog(lt, 0, 800)
    ctx.globalAlpha = alpha * k * k
    ctx.strokeStyle = i % 2 ? PALE : i === 0 ? HOT : ORANGE
    ctx.lineWidth = (1 + 4 * k) * st.unit
    ctx.beginPath()
    ctx.ellipse(st.cx, st.ny + rad * 0.05, rad, rad * FLAT, 0, q.arcA[i], q.arcA[i] + q.arcL[i])
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
