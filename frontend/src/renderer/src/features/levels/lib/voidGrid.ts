import { hexA } from './sceneKit'
import { waveAt } from './voidTimeline'
import type { VoidStage } from './voidStage'

/**
 * A malha do espaço-tempo do marco 80: uma folha quadriculada vista de cima
 * em perspectiva, com o buraco na origem. A massa afunda a folha num funil,
 * a rotação do buraco torce as linhas em espiral perto dele e, no quasar, as
 * ondas que estalam deslocam a folha (nada de círculos desenhados).
 */

const PITCH = 0.4
const DIST = 10
const Z_NEAR = -6
const Z_FAR = 15
const SAMPLES = 64
const COS_P = Math.cos(PITCH)
const SIN_P = Math.sin(PITCH)

export interface VoidGrid {
  /** Linhas de x constante e de z constante (unidades da folha). */
  xs: Float32Array
  zs: Float32Array
  /** Degradê de cima para baixo: some no horizonte. */
  fog: CanvasGradient
  /** Pixels por unidade na profundidade do buraco × distância (foco). */
  focal: number
}

/** Como a folha está num instante. */
export interface Warp {
  /** Profundidade do funil (unidades). */
  depth: number
  /** Torção perto do buraco (rad). */
  twist: number
  /** Força das ondas do quasar. */
  waves: number
  t: number
}

export function makeGrid(st: VoidStage, c0: CanvasRenderingContext2D): VoidGrid {
  const focal = DIST * st.grid
  const half = Math.ceil(st.w / 2 / (st.grid * 0.42)) + 1
  const xs = new Float32Array(half * 2 + 1)
  for (let i = 0; i < xs.length; i++) xs[i] = i - half
  const zs = new Float32Array(Z_FAR - Z_NEAR + 1)
  for (let i = 0; i < zs.length; i++) zs[i] = Z_NEAR + i
  const horizon = st.ny - focal * Math.tan(PITCH)
  const fog = c0.createLinearGradient(0, horizon, 0, st.h)
  fog.addColorStop(0, hexA('#6366f1', 0))
  fog.addColorStop(0.18, hexA('#818cf8', 0.35))
  fog.addColorStop(Math.min(0.9, (st.ny - horizon) / (st.h - horizon) + 0.05), hexA('#c7d2fe', 1))
  fog.addColorStop(1, hexA('#818cf8', 0.55))
  return { xs, zs, fog, focal }
}

/** Projeta o ponto (x, z) da folha deformada; devolve false se passou da câmera. */
function project(
  st: VoidStage,
  g: VoidGrid,
  w: Warp,
  x: number,
  z: number,
  out: Float32Array
): boolean {
  const r = Math.hypot(x, z)
  const pull = 1.3 / (r + 1.3)
  const a = w.twist * pull * pull
  const c = Math.cos(a)
  const s = Math.sin(a)
  const px = x * c - z * s
  const pz = x * s + z * c
  const y = -w.depth * pull + (w.waves > 0 ? w.waves * waveAt(w.t, r) : 0)
  const yy = y * COS_P + pz * SIN_P
  const zz = -y * SIN_P + pz * COS_P + DIST
  if (zz < 0.8) return false
  out[0] = st.cx + (g.focal * px) / zz
  out[1] = st.ny - (g.focal * yy) / zz
  return true
}

const pt = new Float32Array(2)

function strokeLine(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  g: VoidGrid,
  w: Warp,
  fixed: number,
  alongX: boolean,
  from: number,
  to: number
): void {
  ctx.beginPath()
  let open = false
  for (let i = 0; i <= SAMPLES; i++) {
    // Mais pontos perto do buraco (o funil dobra ali).
    const m = (2 * i) / SAMPLES - 1
    const v = m < 0 ? from * (-m) ** 1.7 : to * m ** 1.7
    const ok = alongX ? project(st, g, w, v, fixed, pt) : project(st, g, w, fixed, v, pt)
    if (!ok) {
      open = false
      continue
    }
    if (open) ctx.lineTo(pt[0], pt[1])
    else ctx.moveTo(pt[0], pt[1])
    open = true
  }
  ctx.stroke()
}

export function drawGrid(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  g: VoidGrid,
  w: Warp,
  alpha: number
): void {
  if (alpha <= 0.002) return
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = g.fog
  ctx.lineWidth = Math.max(0.7, st.unit)
  ctx.globalAlpha = alpha
  const xMax = g.xs[g.xs.length - 1]
  for (let i = 0; i < g.xs.length; i++) {
    strokeLine(ctx, st, g, w, g.xs[i], false, Z_NEAR, Z_FAR)
  }
  for (let i = 0; i < g.zs.length; i++) {
    strokeLine(ctx, st, g, w, g.zs[i], true, -xMax, xMax)
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
