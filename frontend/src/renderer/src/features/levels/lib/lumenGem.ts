import { drawGlow, hexA, sparkle } from './sceneKit'
import { makeSprite, stamp, type Sprite } from './sceneSprite'
import type { LumenStage } from './lumenStage'
import {
  beamAt,
  BEAM_HIT,
  gemLitAt,
  hitFlashAt,
  LUMEN_IMPACT_MS,
  meshGlowAt
} from './lumenTimeline'

/**
 * O diamante bruto do começo do marco 70 e o feixe que o acende: o cristal
 * é pré-desenhado duas vezes (apagado e aceso por dentro) e a cena só cruza
 * as duas peças.
 */

/** Contorno do cristal (frações da meia altura) e os dois vértices de dentro. */
const OUTLINE = [
  [0.02, -1],
  [0.4, -0.6],
  [0.63, -0.1],
  [0.5, 0.34],
  [0.06, 1],
  [-0.46, 0.42],
  [-0.65, -0.05],
  [-0.42, -0.58],
  [0.09, -0.27],
  [-0.05, 0.2]
]
/** Facetas (índices de OUTLINE) e quanto cada uma pega de luz. */
const FACETS: [number, number, number, number][] = [
  [0, 1, 8, 1],
  [1, 2, 8, 0.62],
  [7, 0, 8, 0.82],
  [6, 7, 8, 0.45],
  [2, 9, 8, 0.7],
  [6, 8, 9, 0.9],
  [2, 3, 9, 0.38],
  [5, 6, 9, 0.55],
  [3, 4, 9, 0.28],
  [4, 5, 9, 0.48]
]
const FIRE = ['#ff5c7a', '#ffb347', '#fff07a', '#6dffb0', '#5ad8ff', '#7d8bff', '#c77dff']

export interface LumenGem {
  dark: Sprite
  lit: Sprite
  /** Halo do feixe (degradê horizontal em coordenadas locais). */
  beamHalo: CanvasGradient
}

function facetPath(
  g: CanvasRenderingContext2D,
  R: number,
  f: [number, number, number, number]
): void {
  g.beginPath()
  for (let k = 0; k < 3; k++) {
    const p = OUTLINE[f[k]]
    if (k === 0) g.moveTo(p[0] * R, p[1] * R)
    else g.lineTo(p[0] * R, p[1] * R)
  }
  g.closePath()
}

function outlinePath(g: CanvasRenderingContext2D, R: number): void {
  g.beginPath()
  for (let k = 0; k < 8; k++) {
    const p = OUTLINE[k]
    if (k === 0) g.moveTo(p[0] * R, p[1] * R)
    else g.lineTo(p[0] * R, p[1] * R)
  }
  g.closePath()
}

/** Ponto de dentro da faceta (para as sub-facetas da refração). */
function innerPoint(R: number, f: [number, number, number, number], r: () => number): number[] {
  let u = r()
  let v = r()
  if (u + v > 1) {
    u = 1 - u
    v = 1 - v
  }
  const A = OUTLINE[f[0]]
  const B = OUTLINE[f[1]]
  const C = OUTLINE[f[2]]
  const k = 0.25 + 0.5 * r()
  const x = A[0] + (B[0] - A[0]) * u + (C[0] - A[0]) * v
  const y = A[1] + (B[1] - A[1]) * u + (C[1] - A[1]) * v
  const mx = (A[0] + B[0] + C[0]) / 3
  const my = (A[1] + B[1] + C[1]) / 3
  return [(mx + (x - mx) * k) * R, (my + (y - my) * k) * R]
}

/**
 * Cada faceta vira três sub-facetas em volta de um ponto de dentro, com tons
 * vizinhos: o "mosaico" de reflexos que faz o cristal parecer cristal.
 */
function paintFacets(
  g: CanvasRenderingContext2D,
  R: number,
  r: () => number,
  tones: string[],
  fire: number
): void {
  for (const f of FACETS) {
    const [px, py] = innerPoint(R, f, r)
    for (let k = 0; k < 3; k++) {
      const A = OUTLINE[f[k]]
      const B = OUTLINE[f[(k + 1) % 3]]
      const light = Math.min(
        tones.length - 1,
        Math.max(0, Math.round(f[3] * (tones.length - 1) + (r() - 0.5) * 2.2))
      )
      const color = r() < fire ? FIRE[Math.floor(r() * FIRE.length)] : tones[light]
      const grad = g.createLinearGradient(A[0] * R, A[1] * R, px, py)
      grad.addColorStop(0, hexA(color, 0.95))
      grad.addColorStop(1, hexA(tones[Math.max(0, light - 1)], 0.9))
      g.beginPath()
      g.moveTo(A[0] * R, A[1] * R)
      g.lineTo(B[0] * R, B[1] * R)
      g.lineTo(px, py)
      g.closePath()
      g.fillStyle = grad
      g.fill()
    }
  }
}

function strokeFacets(g: CanvasRenderingContext2D, R: number, color: string, lw: number): void {
  g.lineJoin = 'round'
  g.lineWidth = lw
  g.strokeStyle = color
  for (const f of FACETS) {
    facetPath(g, R, f)
    g.stroke()
  }
}

function paintDark(g: CanvasRenderingContext2D, R: number, r: () => number): void {
  paintFacets(g, R, r, ['#020b10', '#051c25', '#0a2e3a', '#0f4352', '#1b6170'], 0)
  strokeFacets(g, R, hexA('#67e8f9', 0.4), Math.max(1, R * 0.008))
  // Fio de luz no contorno de cima (a borda que pega o feixe).
  g.beginPath()
  for (let k = 6; k <= 9; k++) {
    const p = OUTLINE[k % 8]
    if (k === 6) g.moveTo(p[0] * R, p[1] * R)
    else g.lineTo(p[0] * R, p[1] * R)
  }
  g.strokeStyle = 'rgba(165,243,252,.7)'
  g.lineWidth = Math.max(1.5, R * 0.014)
  g.stroke()
}

function paintLit(g: CanvasRenderingContext2D, R: number, r: () => number): void {
  paintFacets(
    g,
    R,
    r,
    ['#0e7490', '#0891b2', '#22d3ee', '#67e8f9', '#a5f3fc', '#e0faff', '#ffffff'],
    0.16
  )
  g.save()
  outlinePath(g, R)
  g.clip()
  const core = g.createRadialGradient(0, -R * 0.1, 0, 0, -R * 0.1, R * 0.55)
  core.addColorStop(0, 'rgba(255,255,255,.75)')
  core.addColorStop(1, 'rgba(165,243,252,0)')
  g.fillStyle = core
  g.fillRect(-R, -R, R * 2, R * 2)
  g.restore()
  strokeFacets(g, R, 'rgba(255,255,255,.9)', Math.max(1, R * 0.011))
}

export function makeGem(st: LumenStage, r: () => number, c0: CanvasRenderingContext2D): LumenGem {
  const R = st.gem
  const box = R * 1.04
  const dark = makeSprite(-box, -box, box * 2, box * 2, 1, (g) => paintDark(g, R, r))
  const lit = makeSprite(-box, -box, box * 2, box * 2, 1, (g) => paintLit(g, R, r))
  const hw = 26 * st.unit
  const beamHalo = c0.createLinearGradient(-hw, 0, hw, 0)
  beamHalo.addColorStop(0, 'rgba(165,243,252,0)')
  beamHalo.addColorStop(0.5, 'rgba(224,250,255,.55)')
  beamHalo.addColorStop(1, 'rgba(165,243,252,0)')
  return { dark, lit, beamHalo }
}

/** O feixe finíssimo que desce do alto até o diamante. */
export function drawBeam(
  ctx: CanvasRenderingContext2D,
  st: LumenStage,
  gem: LumenGem,
  t: number
): void {
  const p = beamAt(t)
  if (p <= 0 || t >= LUMEN_IMPACT_MS) return
  const top = st.ny - st.gem * 0.95
  const head = -10 + (top + 10) * p
  const after = t > BEAM_HIT ? 0.65 + 0.35 * Math.sin(t * 0.03) : 1
  const hw = 26 * st.unit
  ctx.globalCompositeOperation = 'lighter'
  ctx.save()
  ctx.translate(st.cx, 0)
  ctx.globalAlpha = 0.8 * after
  ctx.fillStyle = gem.beamHalo
  ctx.fillRect(-hw, 0, hw * 2, head)
  ctx.restore()
  ctx.globalAlpha = after
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 1.6 * st.unit
  ctx.beginPath()
  ctx.moveTo(st.cx, 0)
  ctx.lineTo(st.cx, head)
  ctx.stroke()
  if (t < BEAM_HIT) {
    drawGlow(ctx, '#e0faff', st.cx, head, 34 * st.unit, 0.9)
    sparkle(ctx, st.cx, head, 22 * st.unit, '#ffffff', 1, t * 0.004)
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** O cristal, que acende por dentro quando o feixe chega e pulsa até partir. */
export function drawGem(
  ctx: CanvasRenderingContext2D,
  st: LumenStage,
  gem: LumenGem,
  t: number
): void {
  if (t >= LUMEN_IMPACT_MS) return
  const lit = gemLitAt(t)
  const breathe = 1 + 0.015 * Math.sin(t * 0.006) + 0.04 * meshGlowAt(t)
  const rot = Math.sin(t * 0.0013) * 0.03
  stamp(ctx, gem.dark, st.cx, st.ny, rot, breathe, Math.min(1, t / 200))
  if (lit > 0) stamp(ctx, gem.lit, st.cx, st.ny, rot, breathe, lit)
  ctx.globalCompositeOperation = 'lighter'
  const flash = hitFlashAt(t)
  const pulse = lit * (0.45 + 0.15 * Math.sin(t * 0.012)) + 0.6 * meshGlowAt(t)
  drawGlow(ctx, '#67e8f9', st.cx, st.ny, st.gem * 2.2, pulse)
  drawGlow(
    ctx,
    '#ffffff',
    st.cx,
    st.ny - st.gem * 0.1,
    st.gem * (0.6 + 1.6 * flash),
    0.5 * lit + flash
  )
  if (flash > 0) {
    // Lampejo horizontal (anamórfico) no instante em que o feixe bate.
    ctx.save()
    ctx.translate(st.cx, st.ny - st.gem * 0.1)
    ctx.scale(6, 0.12)
    drawGlow(ctx, '#a5f3fc', 0, 0, st.gem * 1.2, flash)
    ctx.restore()
  }
  ctx.globalCompositeOperation = 'source-over'
}
