import type { ApexBakery } from './apexBake'
import { TONES } from './apexPalette'
import { glowAt, makePiece, paintLater, type Piece } from './apexPaint'
import { drawShell } from './apexShell'
import type { ApexStage } from './apexStage'
import { depthAt, OPEN_FROM, passFlash, portalRadius, WORLD_TO } from './apexTimeline'
import { drawWorld, type World } from './apexWorld'
import { rng } from './sceneKit'

/**
 * A travessia (900–3600 ms): a câmera mergulha num mundo e, no centro dele,
 * já se abre o portal do próximo (um recorte redondo com a borda acesa na cor
 * do marco). O portal cresce cada vez mais rápido até cobrir a tela; aí o
 * mundo novo vira o de fundo e o próximo portal se abre. Riscos de velocidade
 * e um clarão em cada passagem, maiores a cada mundo.
 */

const WARP = 400

/** Riscos de velocidade saindo do centro (ângulos, comprimentos e forças irregulares). */
function paintWarp(g: CanvasRenderingContext2D, seed: number): void {
  const r = rng(seed)
  g.globalCompositeOperation = 'lighter'
  g.lineCap = 'round'
  for (let i = 0; i < 150; i++) {
    const a = r() * Math.PI * 2
    const d0 = WARP * (0.12 + r() * 0.5)
    const len = WARP * (0.05 + r() ** 2 * 0.4)
    g.strokeStyle = i % 5 ? '#ffffff' : '#fff1b8'
    g.globalAlpha = 0.1 + r() * 0.5
    g.lineWidth = 0.6 + r() * 2.2
    g.beginPath()
    g.moveTo(Math.cos(a) * d0, Math.sin(a) * d0)
    g.lineTo(Math.cos(a) * (d0 + len), Math.sin(a) * (d0 + len))
    g.stroke()
  }
}

export function makeWarp(bakery: ApexBakery, seed: number): Piece {
  const p = makePiece(WARP * 2, WARP * 2, 512)
  paintLater(bakery, OPEN_FROM, p, (g) => paintWarp(g, seed))
  return p
}

/** Escala do mundo que cobre a tela, avançando (`u` de 0 a 1 na passagem). */
const fullZoom = (u: number): number => 1 + 0.85 * u ** 1.4
/** Giro leve da câmera, alternando o lado a cada mundo. */
const roll = (j: number, u: number): number => (j % 2 ? 1 : -1) * 0.07 * u

/** Mundo `j` no portal de raio relativo `p` (0 → 1), com a borda acesa. */
function portal(
  ctx: CanvasRenderingContext2D,
  st: ApexStage,
  world: World,
  rim: Piece,
  glow: Piece,
  j: number,
  p: number,
  t: number
): void {
  const R = st.reach * p
  ctx.save()
  ctx.beginPath()
  ctx.arc(st.cx, st.cy, R, 0, Math.PI * 2)
  ctx.clip()
  drawWorld(ctx, world, t, st.cx, st.cy, 0.42 + 0.58 * p, 0)
  ctx.restore()
  ctx.globalCompositeOperation = 'lighter'
  glowAt(ctx, glow, st.cx, st.cy, R * 1.6, 0.45 * (1 - p * 0.7))
  drawShell(ctx, rim, st.cx, st.cy, R * 1.02, t * 0.004 + j, 1)
  drawShell(ctx, rim, st.cx, st.cy, R * 0.97, -t * 0.003 + j * 2, 0.6)
  ctx.globalCompositeOperation = 'source-over'
}

function warp(ctx: CanvasRenderingContext2D, st: ApexStage, piece: Piece, z: number, t: number): void {
  if (!piece.tex || z < 0) return
  const u = z - Math.floor(z)
  const k = (st.reach / WARP) * (0.7 + 0.9 * u)
  ctx.save()
  ctx.translate(st.cx, st.cy)
  ctx.rotate(Math.floor(z) * 1.7 + t * 0.0004)
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = 0.25 + 0.06 * Math.min(8, z)
  ctx.drawImage(piece.tex.canvas, -WARP * k, -WARP * k, WARP * 2 * k, WARP * 2 * k)
  ctx.restore()
}

/** A travessia no instante t (só desenha entre o primeiro portal e o recuo). */
export function drawVoyage(
  ctx: CanvasRenderingContext2D,
  st: ApexStage,
  worlds: World[],
  rims: Piece[],
  glows: Piece[],
  warpPiece: Piece,
  t: number
): void {
  if (t < OPEN_FROM || t >= WORLD_TO) return
  const z = depthAt(t)
  const j = Math.floor(z)
  const u = z - j
  if (j >= 0) drawWorld(ctx, worlds[j], t, st.cx, st.cy, fullZoom(u), roll(j, u))
  if (j + 1 < worlds.length) portal(ctx, st, worlds[j + 1], rims[j + 1], glows[j + 1], j + 1, portalRadius(u), t)
  warp(ctx, st, warpPiece, z, t)
  const flash = passFlash(t)
  if (flash > 0) {
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = Math.min(1, flash) * 0.22
    ctx.fillStyle = TONES[Math.max(0, j)].light
    ctx.fillRect(0, 0, st.w, st.h)
    glowAt(ctx, glows[Math.max(0, j)], st.cx, st.cy, st.reach * 1.2, flash)
    ctx.globalCompositeOperation = 'source-over'
  }
}

/** O mundo `j` cobrindo a tela no fim da travessia (para o recuo da convergência). */
export function lastZoom(): number {
  return fullZoom(1)
}
