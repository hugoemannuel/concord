import { HUE_ORDER, SPECTRUM, TONES } from './apexPalette'
import { drawPiece, glowAt, makePiece, paintLater, type Piece } from './apexPaint'
import type { ApexBakery } from './apexBake'
import { drawShell } from './apexShell'
import type { ApexStage } from './apexStage'
import {
  collapseAt,
  COLLAPSE_TO,
  pullAt,
  ringAt,
  STREAM_FROM,
  streamAt,
  WORLD_TO
} from './apexTimeline'
import { lastZoom } from './apexVoyage'
import { drawWorld, type World } from './apexWorld'
import { drawGlow, easeIn, easeOutBack, prog, rng } from './sceneKit'

/**
 * A convergência (3600–4790 ms): a câmera recua do último mundo e os nove
 * viram portais num anel em volta do centro. De cada portal sai um rio de luz
 * na cor do marco, levando a essência dele (o leviatã, o colosso, a fênix…)
 * em espiral até o núcleo branco com coroa de arco-íris, que cresce; o anel
 * gira cada vez mais rápido e se fecha no núcleo, e tudo colapsa num ponto.
 */

export interface Converge {
  corona: Piece
  /** Redemoinho de fundo (braços de luz nas cores dos marcos). */
  vortex: Piece
  /** Partículas de luz caindo em espiral para o núcleo. */
  motes: Float32Array
}

const CORONA = 120

/** Coroa de arco-íris do núcleo: brilhos em anel torto, cada trecho numa cor (em ordem). */
function paintCorona(g: CanvasRenderingContext2D, seed: number): void {
  const r = rng(seed)
  g.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 360; i++) {
    const a = r() * Math.PI * 2
    const band = Math.floor((a / (Math.PI * 2)) * SPECTRUM.length) % SPECTRUM.length
    const rad = CORONA * (0.5 + 0.35 * r() ** 1.5)
    drawGlow(g, SPECTRUM[band], Math.cos(a) * rad, Math.sin(a) * rad, 6 + 16 * r(), 0.1 + 0.3 * r())
  }
}

const VORTEX = 300

/** Redemoinho: três braços em espiral de brilhos fracos, o arco-íris de dentro para fora. */
function paintVortex(g: CanvasRenderingContext2D, seed: number): void {
  const r = rng(seed)
  g.globalCompositeOperation = 'lighter'
  for (let i = 0; i < 900; i++) {
    const u = r() ** 0.7
    const a = (i % 3) * ((Math.PI * 2) / 3) + u * 5.2 + (r() - 0.5) * 0.7
    const rad = VORTEX * (0.06 + 0.94 * u)
    const c = SPECTRUM[Math.min(SPECTRUM.length - 1, Math.floor(u * SPECTRUM.length))]
    drawGlow(g, c, Math.cos(a) * rad, Math.sin(a) * rad, VORTEX * (0.02 + 0.06 * r()), 0.05 + 0.12 * r())
  }
}

export function makeConverge(bakery: ApexBakery, r: () => number, motes: number): Converge {
  const corona = makePiece(CORONA * 2, CORONA * 2, 256)
  const seed = Math.floor(r() * 1e9)
  paintLater(bakery, STREAM_FROM, corona, (g) => paintCorona(g, seed))
  const vortex = makePiece(VORTEX * 2, VORTEX * 2, 384)
  paintLater(bakery, WORLD_TO, vortex, (g) => paintVortex(g, seed + 1))
  const m = new Float32Array(motes * 3)
  for (let i = 0; i < motes; i++) {
    m[i * 3] = r() * Math.PI * 2
    m[i * 3 + 1] = 0.5 + r() * 0.8
    m[i * 3 + 2] = r()
  }
  return { corona, vortex, motes: m }
}

const pt = { x: 0, y: 0 }

/** Onde fica o portal/rio `i` no avanço `s` do caminho (0 = no anel, 1 = no núcleo). */
function spiral(st: ApexStage, i: number, s: number, t: number, out: { x: number; y: number }): void {
  const k = ringAt(t)
  const turn = easeIn(prog(t, 3900, 4700)) * 3.2
  const a = -Math.PI / 2 + (i / 9) * Math.PI * 2 + turn + s * 2.6
  const d = k * (1 - s) ** 1.15
  out.x = st.cx + Math.cos(a) * st.ringX * d
  out.y = st.cy + Math.sin(a) * st.ringY * d
}

/** Portal `i` no anel, com o mundo dentro; o último (a galáxia) vem do tamanho da tela. */
function ringPortal(
  ctx: CanvasRenderingContext2D,
  st: ApexStage,
  world: World,
  rim: Piece,
  i: number,
  t: number
): void {
  const open = i === 8 ? 1 : easeOutBack(prog(t, WORLD_TO + i * 30, WORLD_TO + 260 + i * 30))
  if (open <= 0) return
  spiral(st, i, 0, t, pt)
  const pull = pullAt(t)
  const k = ringAt(t)
  let R = st.portalR * open * (0.35 + 0.65 * k)
  let x = pt.x
  let y = pt.y
  let zoom = (R * 2.4) / st.min
  if (i === 8 && pull < 1) {
    R = st.reach + (R - st.reach) * pull
    x = st.cx + (x - st.cx) * pull
    y = st.cy + (y - st.cy) * pull
    zoom = lastZoom() + (zoom - lastZoom()) * pull
  }
  ctx.save()
  ctx.beginPath()
  ctx.arc(x, y, R, 0, Math.PI * 2)
  ctx.clip()
  drawWorld(ctx, world, t, x, y, zoom, 0)
  ctx.restore()
  ctx.globalCompositeOperation = 'lighter'
  drawShell(ctx, rim, x, y, R * 1.06, t * 0.005 + i, 0.9)
  ctx.globalCompositeOperation = 'source-over'
}

/** Rio de luz do portal `i` até a cabeça (três traços: halo, corpo e fio branco). */
function stream(ctx: CanvasRenderingContext2D, st: ApexStage, i: number, t: number): number {
  const head = streamAt(t, i)
  if (head <= 0) return head
  const tail = Math.max(0, head - 0.5)
  const widths = [0.05, 0.018, 0.006]
  const colors = [TONES[i].color, TONES[i].color, '#ffffff']
  const alphas = [0.22, 0.55, 0.9]
  for (let L = 0; L < 3; L++) {
    ctx.beginPath()
    for (let k = 0; k <= 18; k++) {
      spiral(st, i, tail + ((head - tail) * k) / 18, t, pt)
      if (k === 0) ctx.moveTo(pt.x, pt.y)
      else ctx.lineTo(pt.x, pt.y)
    }
    ctx.strokeStyle = colors[L]
    ctx.globalAlpha = alphas[L] * collapseAt(t)
    ctx.lineWidth = st.min * widths[L] * (1 - head * 0.5)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  return head
}

function essence(
  ctx: CanvasRenderingContext2D,
  st: ApexStage,
  piece: Piece,
  glow: Piece,
  i: number,
  head: number,
  t: number
): void {
  if (head <= 0 || head >= 1) return
  spiral(st, i, head, t, pt)
  const x = pt.x
  const y = pt.y
  spiral(st, i, Math.min(1, head + 0.02), t, pt)
  const size = st.min * 0.075 * (1 - head * 0.75) * (0.4 + 0.6 * prog(head, 0, 0.12))
  ctx.globalCompositeOperation = 'lighter'
  glowAt(ctx, glow, x, y, size * 2.4, 0.7)
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(Math.atan2(pt.y - y, pt.x - x) + Math.PI * (i % 2))
  drawPiece(ctx, piece, size)
  ctx.restore()
  ctx.globalCompositeOperation = 'source-over'
}

function core(ctx: CanvasRenderingContext2D, st: ApexStage, cv: Converge, white: Piece, t: number): void {
  const grow = easeIn(prog(t, 3800, 4650)) * collapseAt(t)
  if (grow <= 0) return
  const R = st.min * (0.05 + 0.2 * grow)
  ctx.globalCompositeOperation = 'lighter'
  if (cv.corona.tex) {
    for (let k = 0; k < 2; k++) {
      ctx.save()
      ctx.translate(st.cx, st.cy)
      ctx.rotate(t * (k ? -0.004 : 0.006))
      ctx.globalAlpha = 0.9 * grow
      drawPiece(ctx, cv.corona, (R / CORONA) * (1.6 + k * 0.5))
      ctx.restore()
    }
  }
  glowAt(ctx, white, st.cx, st.cy, R * 1.8, 0.95 * grow + 0.15 * Math.sin(t * 0.05))
  ctx.globalCompositeOperation = 'source-over'
}

function motes(ctx: CanvasRenderingContext2D, st: ApexStage, m: Float32Array, t: number): void {
  const on = prog(t, 3700, 3900) * collapseAt(t)
  if (on <= 0) return
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < m.length; i += 3) {
    const u = (t / 900 + m[i + 2]) % 1
    const a = m[i] + u * 4
    const d = st.reach * m[i + 1] * (1 - u) ** 1.5
    const c = TONES[HUE_ORDER[(i / 3) % HUE_ORDER.length]].color
    drawGlow(ctx, c, st.cx + Math.cos(a) * d, st.cy + Math.sin(a) * d * 0.8, st.min * 0.012, on * u)
  }
  ctx.globalCompositeOperation = 'source-over'
}

/** A convergência inteira (do recuo ao colapso). */
export function drawConverge(
  ctx: CanvasRenderingContext2D,
  st: ApexStage,
  cv: Converge,
  worlds: World[],
  rims: Piece[],
  essences: Piece[],
  glows: Piece[],
  white: Piece,
  t: number
): void {
  if (t < WORLD_TO || t >= COLLAPSE_TO) return
  const fade = collapseAt(t)
  if (cv.vortex.tex) {
    ctx.save()
    ctx.translate(st.cx, st.cy)
    ctx.rotate(t * 0.0008 + easeIn(prog(t, 3900, 4700)) * 4)
    ctx.scale(1, 0.8)
    ctx.globalCompositeOperation = 'lighter'
    ctx.globalAlpha = pullAt(t) * fade * 0.9
    drawPiece(ctx, cv.vortex, (st.reach / VORTEX) * (0.5 + 0.7 * ringAt(t)))
    ctx.restore()
  }
  ctx.globalAlpha = fade
  for (let i = 0; i < 8; i++) ringPortal(ctx, st, worlds[i], rims[i], i, t)
  ringPortal(ctx, st, worlds[8], rims[8], 8, t)
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  for (let i = 0; i < 9; i++) {
    const head = stream(ctx, st, i, t)
    essence(ctx, st, essences[i], glows[i], i, head, t)
    ctx.globalCompositeOperation = 'lighter'
  }
  ctx.globalCompositeOperation = 'source-over'
  motes(ctx, st, cv.motes, t)
  core(ctx, st, cv, white, t)
  ctx.globalAlpha = 1
}
