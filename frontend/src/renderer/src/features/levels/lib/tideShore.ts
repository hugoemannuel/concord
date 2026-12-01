import { drawGlow, easeOut, prog, sparkle } from './sceneKit'
import { stamp } from './sceneSprite'
import type { TideArt } from './tideArt'
import type { TideStage } from './tideStage'

/**
 * O que dá escala à onda do marco 40: a areia molhada que o mar deixa à
 * mostra quando recua (com brilhos e a linha d'água), o farol na ponta das
 * pedras varrendo o mar com o facho e o veleiro minúsculo que a onda
 * levanta. Posições fixas; por quadro só se move o facho, o barco e os
 * brilhos.
 */

const GLINTS = 18
const GOLD = '#fde68a'
const WARM = '#fff3c4'
const SILHOUETTE = '#01050f'

export interface Shore {
  /** Brilhos na areia: [x, y, fase]… */
  glints: Float32Array
  lighthouseX: number
}

export function makeShore(st: TideStage, art: TideArt, r: () => number): Shore {
  const glints = new Float32Array(GLINTS * 3)
  for (let i = 0; i < GLINTS; i++) {
    glints[i * 3] = r() * st.w
    glints[i * 3 + 1] = art.sandTop + (st.h - art.sandTop) * (0.1 + r() * 0.85)
    glints[i * 3 + 2] = r() * 6
  }
  return { glints, lighthouseX: st.w * (st.w < 600 ? 0.2 : 0.15) }
}

/** Linha d'água: sobe do pé da tela até o topo da areia enquanto o mar recua. */
export const shoreLine = (st: TideStage, art: TideArt, t: number): number =>
  st.h - (st.h - art.sandTop) * easeOut(prog(t, 80, 950))

/**
 * A areia à mostra entre a linha d'água e a borda de baixo (até o pé da onda
 * chegar nela), os brilhos molhados e a espuma da linha d'água.
 */
export function drawShore(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  art: TideArt,
  shore: Shore,
  t: number,
  base: number,
  k: number
): void {
  const top = Math.max(shoreLine(st, art, t), base)
  if (top >= st.h - 1) return
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, top, st.w, st.h - top)
  ctx.clip()
  stamp(ctx, art.sand, 0, 0, 0, 1, k)
  for (let i = 0; i < shore.glints.length; i += 3) {
    const y = shore.glints[i + 1]
    if (y < top) continue
    const tw = Math.max(0, Math.sin(t * 0.006 + shore.glints[i + 2])) ** 4
    sparkle(ctx, shore.glints[i], y, 7 * st.unit * tw, i % 2 ? GOLD : '#a5f3fc', k * tw)
  }
  ctx.restore()
  ctx.strokeStyle = '#e6f1ff'
  ctx.globalAlpha = 0.7 * k
  ctx.lineWidth = 3 * st.unit
  ctx.beginPath()
  for (let s = 0; s <= 24; s++) {
    const x = (s / 24) * st.w
    const y = top + Math.sin(x * 0.03 + t * 0.005) * 3 * st.unit
    if (s === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.globalAlpha = 1
}

/** O farol pequeno nas pedras do horizonte, com o facho varrendo de um lado ao outro. */
export function drawLighthouse(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  shore: Shore,
  t: number,
  k: number
): void {
  const u = st.unit
  const x = shore.lighthouseX
  const y = st.horizon + 2 * u
  ctx.globalAlpha = k
  ctx.fillStyle = SILHOUETTE
  ctx.beginPath()
  ctx.moveTo(x - 60 * u, y + 4 * u)
  ctx.quadraticCurveTo(x - 30 * u, y - 14 * u, x, y - 10 * u)
  ctx.quadraticCurveTo(x + 34 * u, y - 12 * u, x + 70 * u, y + 4 * u)
  ctx.closePath()
  ctx.moveTo(x - 6 * u, y - 10 * u)
  ctx.lineTo(x - 3.5 * u, y - 42 * u)
  ctx.lineTo(x + 3.5 * u, y - 42 * u)
  ctx.lineTo(x + 6 * u, y - 10 * u)
  ctx.closePath()
  ctx.fill()
  const lampY = y - 46 * u
  const sweep = Math.sin(t * 0.0032)
  const len = st.w * 0.45 * (0.35 + 0.65 * Math.abs(sweep))
  const dir = sweep >= 0 ? 1 : -1
  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = WARM
  ctx.globalAlpha = 0.2 * k
  ctx.beginPath()
  ctx.moveTo(x, lampY)
  ctx.lineTo(x + dir * len, lampY - 26 * u)
  ctx.lineTo(x + dir * len, lampY + 22 * u)
  ctx.closePath()
  ctx.fill()
  drawGlow(ctx, GOLD, x, lampY, 26 * u, k)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/**
 * O veleiro na face da onda da frente: começa no pé e é levantado até perto
 * da crista. `footY`/`crestY` são o pé e a crista da onda no x do barco.
 */
export function drawSailboat(
  ctx: CanvasRenderingContext2D,
  st: TideStage,
  t: number,
  footY: number,
  crestY: number,
  k: number
): void {
  const lift = 0.06 + 0.5 * easeOut(prog(t, 820, 1340))
  const x = st.w * 0.68
  const y = footY - (footY - crestY) * lift
  const s = 15 * st.unit
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-0.35 * lift + Math.sin(t * 0.01) * 0.12)
  ctx.globalAlpha = k
  ctx.fillStyle = SILHOUETTE
  ctx.beginPath()
  ctx.moveTo(-s, 0)
  ctx.lineTo(s, 0)
  ctx.lineTo(s * 0.7, s * 0.35)
  ctx.lineTo(-s * 0.7, s * 0.35)
  ctx.closePath()
  ctx.moveTo(-s * 0.05, 0)
  ctx.lineTo(-s * 0.05, -s * 1.9)
  ctx.lineTo(s * 0.85, -s * 0.15)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
  ctx.globalCompositeOperation = 'lighter'
  drawGlow(ctx, GOLD, x, y - s * 1.8, 6 * st.unit, k)
  ctx.globalCompositeOperation = 'source-over'
}
