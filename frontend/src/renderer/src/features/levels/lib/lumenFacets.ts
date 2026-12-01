import { prog, easeOut } from './sceneKit'
import { makeSprite } from './sceneSprite'
import type { LumenMesh } from './lumenMesh'
import type { LumenStage } from './lumenStage'
import { FACETS_TO, LUMEN_IMPACT_MS } from './lumenTimeline'

/**
 * Impacto 1 do marco 70: a tela se parte nas facetas da malha. O último
 * quadro antes do impacto é pré-desenhado uma vez (o "vidro") e cada faceta
 * é um triângulo preenchido com ele, girando e voando para fora e para a
 * câmera, com um reflexo que acende quando ela vira.
 */

export interface Facets {
  /** O quadro congelado como padrão (null sem contexto 2D: facetas lisas). */
  glass: CanvasPattern | null
  fx: Float32Array
  fy: Float32Array
  dx: Float32Array
  dy: Float32Array
  dist: Float32Array
  spin: Float32Array
  delay: Float32Array
}

export function makeFacets(
  st: LumenStage,
  mesh: LumenMesh,
  r: () => number,
  c0: CanvasRenderingContext2D,
  paintFrame: (g: CanvasRenderingContext2D) => void
): Facets {
  const shot = makeSprite(0, 0, st.w, st.h, 1, paintFrame)
  const glass = shot.canvas ? c0.createPattern(shot.canvas, 'no-repeat') : null
  const n = mesh.tris.length / 3
  const f = {
    fx: new Float32Array(n),
    fy: new Float32Array(n),
    dx: new Float32Array(n),
    dy: new Float32Array(n),
    dist: new Float32Array(n),
    spin: new Float32Array(n),
    delay: new Float32Array(n)
  }
  const p = mesh.pts
  for (let i = 0; i < n; i++) {
    let x = 0
    let y = 0
    for (let k = 0; k < 3; k++) {
      x += p[mesh.tris[i * 3 + k] * 2] / 3
      y += p[mesh.tris[i * 3 + k] * 2 + 1] / 3
    }
    const d = Math.hypot(x, y) || 1
    f.fx[i] = st.cx + x
    f.fy[i] = st.ny + y
    f.dx[i] = x / d
    f.dy[i] = y / d
    // Os de perto do centro saem primeiro e voam mais (vêm para a câmera).
    f.dist[i] = (0.35 + 0.65 * r()) * (st.reach * 0.55 + d * 0.7)
    f.spin[i] = (r() - 0.5) * 3.2
    f.delay[i] = (d / st.reach) * 110 + r() * 40
  }
  return { glass, ...f }
}

function triPath(ctx: CanvasRenderingContext2D, st: LumenStage, mesh: LumenMesh, i: number): void {
  const p = mesh.pts
  ctx.beginPath()
  for (let k = 0; k < 3; k++) {
    const v = mesh.tris[i * 3 + k]
    if (k === 0) ctx.moveTo(st.cx + p[v * 2], st.ny + p[v * 2 + 1])
    else ctx.lineTo(st.cx + p[v * 2], st.ny + p[v * 2 + 1])
  }
  ctx.closePath()
}

export function drawFacets(
  ctx: CanvasRenderingContext2D,
  st: LumenStage,
  mesh: LumenMesh,
  f: Facets,
  t: number
): void {
  if (t < LUMEN_IMPACT_MS || t > FACETS_TO) return
  ctx.lineJoin = 'round'
  for (let i = 0; i < f.fx.length; i++) {
    const p = easeOut(prog(t, LUMEN_IMPACT_MS + f.delay[i], FACETS_TO))
    const alpha = 1 - prog(p, 0.4, 0.92)
    if (alpha <= 0.01) continue
    const scale =
      1 +
      p * (0.4 + 1.6 * (1 - Math.min(1, Math.hypot(f.fx[i] - st.cx, f.fy[i] - st.ny) / st.reach)))
    const rot = f.spin[i] * p
    // Giro em 3D: a faceta afina quando fica de lado e é aí que o reflexo acende.
    const flip = Math.cos(f.spin[i] * p * 1.8)
    ctx.save()
    ctx.translate(f.fx[i] + f.dx[i] * f.dist[i] * p, f.fy[i] + f.dy[i] * f.dist[i] * p)
    ctx.rotate(rot)
    ctx.scale(scale * (0.15 + 0.85 * Math.abs(flip)), scale)
    ctx.translate(-f.fx[i], -f.fy[i])
    triPath(ctx, st, mesh, i)
    ctx.globalAlpha = alpha
    ctx.fillStyle = f.glass ?? '#0b2730'
    ctx.fill()
    ctx.globalCompositeOperation = 'lighter'
    const sheen = (1 - Math.abs(flip)) ** 3
    if (sheen > 0.02) {
      ctx.globalAlpha = alpha * 0.75 * sheen
      ctx.fillStyle = '#cffafe'
      ctx.fill()
    }
    ctx.globalAlpha = alpha * 0.85
    ctx.strokeStyle = '#a5f3fc'
    ctx.lineWidth = (1.2 * st.unit) / scale
    ctx.stroke()
    ctx.globalCompositeOperation = 'source-over'
    ctx.restore()
  }
  ctx.globalAlpha = 1
}
