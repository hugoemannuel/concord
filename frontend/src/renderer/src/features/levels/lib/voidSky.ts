import type { VoidArt } from './voidArt'
import type { VoidStage } from './voidStage'

/**
 * O céu do marco 80 como padrões (mosaicos de estrelas que repetem). Para a
 * luz curvar, o céu é desenhado em anéis em volta do buraco: cada anel gira
 * e encolhe mais quanto mais perto do centro (as estrelas escorrem em
 * espiral) e, colado na sombra, aumenta (a lente empurra a imagem para fora).
 * Com o puxão forte cada anel sai três vezes, no instante e um pouco antes:
 * vira o risco curvo das estrelas arrastadas.
 */

const RINGS = 10
const TRAILS = [0, 14, 28, 42, 56, 70] as const
const TRAIL_ALPHA = [1, 0.5, 0.36, 0.26, 0.18, 0.1] as const
/** Só os anéis de dentro (onde o céu corre rápido) ganham rastro. */
const TRAIL_RINGS = 6

export interface VoidSky {
  far: CanvasPattern | null
  near: CanvasPattern | null
  /** Raios dos anéis (de dentro para fora). */
  radii: Float32Array
}

export function makeSky(st: VoidStage, art: VoidArt, c0: CanvasRenderingContext2D): VoidSky {
  const radii = new Float32Array(RINGS + 1)
  const inner = st.rs * 0.8
  const outer = st.reach * 1.08
  for (let i = 0; i <= RINGS; i++) radii[i] = inner * (outer / inner) ** (i / RINGS)
  const pattern = (c: HTMLCanvasElement | null): CanvasPattern | null =>
    c ? c0.createPattern(c, 'repeat') : null
  return { far: pattern(art.far.canvas), near: pattern(art.near.canvas), radii }
}

/** O que dobra o céu num instante: puxão (0–1), lente (0–1) e giro lento de fundo. */
export interface Bend {
  pull: number
  lens: number
  drift: number
}

/** Giro e escala de um anel de raio médio `rm` (a escala < 1 traz as estrelas para dentro). */
function ringTransform(st: VoidStage, rm: number, b: Bend, out: Float32Array): void {
  const near = st.rs / rm
  out[0] = b.drift + b.pull * 2.6 * Math.min(4, near * 2.2) ** 1.3
  const flow = 1 - b.pull * 0.7 * Math.min(1, (near * 3) ** 0.8)
  out[1] = Math.max(0.12, flow) * (1 + b.lens * 1.4 * Math.min(1.5, near * 1.25) ** 2)
}

const tf = new Float32Array(2)

function fillRing(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  pattern: CanvasPattern,
  r0: number,
  r1: number,
  rot: number,
  scale: number
): void {
  ctx.save()
  ctx.translate(st.cx, st.ny)
  ctx.rotate(rot)
  ctx.scale(scale, scale)
  ctx.beginPath()
  ctx.arc(0, 0, r1 / scale, 0, Math.PI * 2)
  if (r0 > 0) ctx.arc(0, 0, r0 / scale, 0, Math.PI * 2, true)
  ctx.fillStyle = pattern
  ctx.fill()
  ctx.restore()
}

/** Céu parado (deriva lenta): um retângulo por camada. */
function calmSky(ctx: CanvasRenderingContext2D, st: VoidStage, sky: VoidSky, drift: number): void {
  for (const p of [sky.far, sky.near]) {
    if (!p) continue
    fillRing(ctx, st, p, 0, st.reach * 1.1, drift, 1)
  }
}

/** Desenha o céu dobrado; `bendAt` dá a dobra de um instante (para os rastros). */
export function drawSky(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  sky: VoidSky,
  t: number,
  alpha: number,
  bendAt: (t: number, out: Bend) => void,
  bend: Bend
): void {
  if (alpha <= 0.002) return
  ctx.globalCompositeOperation = 'lighter'
  bendAt(t, bend)
  if (bend.pull < 0.01 && bend.lens < 0.01) {
    ctx.globalAlpha = alpha
    calmSky(ctx, st, sky, bend.drift)
  } else {
    const trails = bend.pull > 0.08 ? TRAILS.length : 1
    for (let k = trails - 1; k >= 0; k--) {
      bendAt(t - TRAILS[k], bend)
      ctx.globalAlpha = alpha * TRAIL_ALPHA[k]
      for (let i = 0; i < RINGS; i++) {
        const r0 = i === 0 ? 0 : sky.radii[i]
        const r1 = sky.radii[i + 1]
        ringTransform(st, (sky.radii[i] + r1) / 2, bend, tf)
        // Os rastros só levam as estrelas fortes (as fracas viram névoa).
        if (k > 0 && i >= TRAIL_RINGS) continue
        // As fracas só giram: escalar mudaria a densidade e o anel apareceria.
        if (sky.far && k === 0) fillRing(ctx, st, sky.far, r0, r1, tf[0], 1)
        if (sky.near) fillRing(ctx, st, sky.near, r0, r1, tf[0], tf[1])
      }
    }
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
