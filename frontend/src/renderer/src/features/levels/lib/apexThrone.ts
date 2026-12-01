import type { ApexBakery } from './apexBake'
import { glowAt, makePiece, paintLater, type Piece } from './apexPaint'
import type { ApexStage } from './apexStage'
import { CROWN_LAND_MS, fadeAt, THRONE_MS, throneAt } from './apexTimeline'
import { drawWorld, type World } from './apexWorld'
import { prog, rng, sparkle } from './sceneKit'

/**
 * O trono (6300 ms em diante): os nove mundos viram esferas em órbita em
 * volta da coroa, cada uma com o mundo dentro, sombra, brilho e atmosfera na
 * cor do marco (as de trás passam atrás da palavra, as da frente por baixo da
 * faixa); feixes de luz descendo do alto e chuva de ouro (as partículas).
 */

export interface Throne {
  shade: Piece
  beams: Piece
  /** Flocos de ouro: [x (0–1), velocidade, fase] por floco. */
  rain: Float32Array
  /** Centro da glória (atrás da coroa) e o alcance dos raios. */
  gloryY: number
  len: number
}

function paintShade(g: CanvasRenderingContext2D): void {
  const dark = g.createRadialGradient(-0.35, -0.4, 0.1, 0, 0, 1)
  dark.addColorStop(0, 'rgba(0,0,0,0)')
  dark.addColorStop(0.55, 'rgba(0,0,0,.15)')
  dark.addColorStop(0.92, 'rgba(0,0,8,.8)')
  dark.addColorStop(1, 'rgba(0,0,8,.9)')
  g.fillStyle = dark
  g.beginPath()
  g.arc(0, 0, 1, 0, Math.PI * 2)
  g.fill()
  const spec = g.createRadialGradient(-0.4, -0.45, 0, -0.4, -0.45, 0.45)
  spec.addColorStop(0, 'rgba(255,255,255,.7)')
  spec.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = spec
  g.fill()
  g.strokeStyle = 'rgba(255,255,255,.35)'
  g.lineWidth = 0.03
  g.beginPath()
  g.arc(0, 0, 0.98, Math.PI * 0.95, Math.PI * 1.6)
  g.stroke()
}

/** A glória atrás da coroa: raios irregulares que somem com a distância. */
function paintGlory(g: CanvasRenderingContext2D, len: number, seed: number): void {
  const r = rng(seed)
  const fall = g.createRadialGradient(0, 0, 0, 0, 0, len)
  fall.addColorStop(0, 'rgba(255,248,220,.9)')
  fall.addColorStop(0.3, 'rgba(255,214,107,.35)')
  fall.addColorStop(1, 'rgba(255,214,107,0)')
  g.globalCompositeOperation = 'lighter'
  g.fillStyle = fall
  for (let i = 0; i < 34; i++) {
    const a = -Math.PI / 2 + (r() - 0.5) * 3.4
    const wide = 0.01 + r() ** 2 * 0.06
    const l = len * (0.5 + r() * 0.5)
    g.globalAlpha = 0.12 + r() * 0.4
    g.beginPath()
    g.moveTo(0, 0)
    g.lineTo(Math.cos(a - wide) * l, Math.sin(a - wide) * l)
    g.lineTo(Math.cos(a + wide) * l, Math.sin(a + wide) * l)
    g.closePath()
    g.fill()
  }
}

export function makeThrone(st: ApexStage, bakery: ApexBakery, r: () => number, rain: number, gloryY: number): Throne {
  const shade = makePiece(2, 2, 160)
  paintLater(bakery, THRONE_MS - 400, shade, paintShade)
  const len = st.reach * 1.1
  const beams = makePiece(len * 2, len * 2, 384)
  const seed = Math.floor(r() * 1e9)
  paintLater(bakery, THRONE_MS - 400, beams, (g) => paintGlory(g, len, seed))
  const flakes = new Float32Array(rain * 3)
  const rr = rng(Math.floor(r() * 1e9))
  for (let i = 0; i < rain; i++) {
    flakes[i * 3] = rr()
    flakes[i * 3 + 1] = 0.12 + rr() * 0.18
    flakes[i * 3 + 2] = rr() * 6
  }
  return { shade, beams, rain: flakes, gloryY, len }
}

const pt = { x: 0, y: 0, depth: 0 }

function orbit(st: ApexStage, i: number, t: number, open: number): void {
  const a = (i / 9) * Math.PI * 2 + (t - THRONE_MS) * 0.0006 + 0.3
  pt.depth = Math.sin(a)
  pt.x = st.cx + Math.cos(a) * st.orbitX * (0.3 + 0.7 * open)
  pt.y = st.cy - st.h * 0.02 + Math.sin(a) * st.orbitY * (0.3 + 0.7 * open)
}

/** As esferas de trás (`front` = false) ou as da frente. */
export function drawSpheres(
  ctx: CanvasRenderingContext2D,
  st: ApexStage,
  th: Throne,
  worlds: World[],
  glows: Piece[],
  t: number,
  front: boolean
): void {
  const open = throneAt(t)
  if (open <= 0) return
  const fade = fadeAt(t)
  for (let i = 0; i < worlds.length; i++) {
    orbit(st, i, t, open)
    if (pt.depth >= 0 !== front) continue
    const R = st.min * 0.07 * (1 + 0.38 * pt.depth) * open
    if (R < 1) continue
    const x = pt.x
    const y = pt.y
    const dim = (0.55 + 0.45 * (pt.depth + 1) * 0.5) * fade
    ctx.globalCompositeOperation = 'lighter'
    glowAt(ctx, glows[i], x, y, R * 2.4, 0.55 * dim)
    ctx.globalCompositeOperation = 'source-over'
    ctx.save()
    ctx.beginPath()
    ctx.arc(x, y, R, 0, Math.PI * 2)
    ctx.clip()
    ctx.globalAlpha = dim
    drawWorld(ctx, worlds[i], t, x, y, (R * 2.6) / st.min, 0)
    ctx.restore()
    if (th.shade.tex) {
      ctx.globalAlpha = dim
      ctx.drawImage(th.shade.tex.canvas, x - R, y - R, R * 2, R * 2)
    }
    ctx.globalAlpha = 1
  }
}

/** Chuva de ouro, desde a coroa cravar. */
function drawRain(ctx: CanvasRenderingContext2D, st: ApexStage, th: Throne, t: number, fade: number): void {
  const on = prog(t, CROWN_LAND_MS, CROWN_LAND_MS + 400) * fade
  if (on <= 0) return
  const f = th.rain
  for (let i = 0; i < f.length; i += 3) {
    const y = (((t - CROWN_LAND_MS) * f[i + 1] * st.h) / 1000 + f[i + 2] * st.h * 0.16) % (st.h * 1.1) - st.h * 0.05
    const x = f[i] * st.w + Math.sin(t * 0.002 + f[i + 2]) * st.min * 0.02
    const tw = 0.55 + 0.45 * Math.sin(t * 0.015 + f[i + 2] * 3)
    sparkle(ctx, x, y, st.min * 0.012 * (0.6 + tw * 0.6), i % 2 ? '#ffd66b' : '#fff8dc', on * tw, t * 0.002)
  }
}

/** A glória atrás da coroa (raios) e a chuva de ouro. */
export function drawGlory(ctx: CanvasRenderingContext2D, st: ApexStage, th: Throne, t: number): void {
  const open = throneAt(t)
  const fade = fadeAt(t)
  ctx.globalCompositeOperation = 'lighter'
  drawRain(ctx, st, th, t, fade)
  if (th.beams.tex && open > 0) {
    ctx.save()
    ctx.translate(st.cx, th.gloryY)
    ctx.rotate(Math.sin(t * 0.0012) * 0.05)
    ctx.globalAlpha = open * fade * (0.75 + 0.25 * Math.sin(t * 0.004))
    ctx.drawImage(th.beams.tex.canvas, -th.len, -th.len, th.len * 2, th.len * 2)
    ctx.restore()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
