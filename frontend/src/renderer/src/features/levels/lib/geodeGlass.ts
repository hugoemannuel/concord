import { makeCrackNet, traceNet, type CrackNet } from './geodeCracks'
import { ringCells, traceRing, type Cell } from './geodeShatter'
import type { GeodeStage } from './geodeStage'
import { GEODE_IMPACT_MS, glassDrop, GLASS_DROP_FROM, GLASS_DROP_TO, glassRun } from './geodeTimeline'
import { drawGlow, prog, sparkle } from './sceneKit'

/**
 * O soco do colosso racha a tela do marco 50 como vidro: o quadro do impacto
 * fica congelado num canvas (pintado uma vez), as rachaduras correm a partir
 * do ponto do golpe e os cacos (pedaços daquela imagem) voam na câmera e
 * caem, mostrando o monólito atrás. A moldura de fora cai inteira.
 */

/** Resolução do quadro congelado em relação ao canvas da cena. */
const FROZEN_RES = 0.6

/** Pinta a cena num instante (para congelar o quadro do impacto). */
export type PaintAt = (g: CanvasRenderingContext2D, t: number) => void

export interface Glass {
  canvas: HTMLCanvasElement | null
  g: CanvasRenderingContext2D | null
  painted: boolean
  scale: number
  net: CrackNet
  cells: Cell[]
  /** Contorno de fora do anel do meio (o furo da moldura). */
  hole: Float32Array
  /** Contorno do miolo (onde o primeiro anel corta). */
  core: Float32Array
  /** Quais trechos dos anéis aparecem como rachadura (miolo e depois o de fora). */
  ringOn: Uint8Array
  /** Raios (distância) onde os anéis cortam. */
  r1: number
  r2: number
  x: number
  y: number
}

export function makeGlass(
  st: GeodeStage,
  n: number,
  x: number,
  y: number,
  r: () => number,
  c0: CanvasRenderingContext2D
): Glass {
  const reach = Math.hypot(Math.max(x, st.w - x), Math.max(y, st.h - y))
  const mains = Math.max(3, Math.floor(n / 2))
  const net = makeCrackNet(
    { ox: x, oy: y, mains, branches: 0, reach, step: 34 * st.unit, wobble: 0.45 },
    r
  )
  const r1 = reach * 0.2
  const r2 = reach * 0.5
  const { cells, hole, core } = ringCells(net, r1, r2, r)
  const cw = (c0.canvas && c0.canvas.width) || st.w
  const ch = (c0.canvas && c0.canvas.height) || st.h
  const canvas = document.createElement('canvas')
  // Meia resolução basta: os cacos ficam pouco tempo parados (e economiza memória).
  canvas.width = Math.max(1, Math.round(cw * FROZEN_RES))
  canvas.height = Math.max(1, Math.round(ch * FROZEN_RES))
  const g = canvas.getContext('2d')
  return {
    canvas: g ? canvas : null,
    g,
    painted: false,
    scale: (cw * FROZEN_RES) / st.w,
    net,
    // Com poucas partículas não há cacos: a tela inteira cai como uma peça só.
    cells: n >= 6 ? cells : [],
    hole: Float32Array.from(n >= 6 ? hole : []),
    core: Float32Array.from(core),
    ringOn: Uint8Array.from({ length: mains * 2 }, (_, i) => (r() < (i < mains ? 0.75 : 0.5) ? 1 : 0)),
    r1,
    r2,
    x,
    y
  }
}

/** Partículas usadas (cada caco que voa conta). */
export const glassParticles = (gl: Glass): number => gl.cells.length

function freeze(gl: Glass, paint: PaintAt): void {
  if (gl.painted || !gl.g) return
  gl.g.setTransform(gl.scale, 0, 0, gl.scale, 0, 0)
  paint(gl.g, GEODE_IMPACT_MS - 8)
  gl.g.globalAlpha = 1
  gl.g.globalCompositeOperation = 'source-over'
  gl.painted = true
}

function tracePoly(ctx: CanvasRenderingContext2D, pts: Float32Array): void {
  ctx.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1])
  ctx.closePath()
}

/** A imagem congelada dentro do caminho atual, com a borda do vidro acesa. */
function blitClipped(ctx: CanvasRenderingContext2D, st: GeodeStage, gl: Glass): void {
  ctx.save()
  ctx.clip()
  if (gl.canvas) ctx.drawImage(gl.canvas, 0, 0, st.w, st.h)
  ctx.restore()
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = '#e0f2fe'
  ctx.lineWidth = 2.2 * st.unit
  ctx.stroke()
  ctx.globalCompositeOperation = 'source-over'
}

/** As rachaduras: fio escuro, fio de gelo e o brilho violeta. */
function drawCracks(ctx: CanvasRenderingContext2D, st: GeodeStage, gl: Glass, run: number): void {
  const front = run * gl.net.far
  traceNet(ctx, gl.net, front)
  if (front >= gl.r1) traceRing(ctx, gl.core, gl.ringOn, 0)
  if (front >= gl.r2) traceRing(ctx, gl.hole, gl.ringOn, gl.core.length / 4)
  ctx.lineJoin = 'miter'
  ctx.strokeStyle = '#05010a'
  ctx.globalAlpha = 0.7
  ctx.lineWidth = 3.5 * st.unit
  ctx.stroke()
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = '#a855f7'
  ctx.globalAlpha = 0.5
  ctx.lineWidth = 7 * st.unit
  ctx.stroke()
  ctx.strokeStyle = '#f0f9ff'
  ctx.globalAlpha = 1
  ctx.lineWidth = 1.3 * st.unit
  ctx.stroke()
  ctx.globalCompositeOperation = 'source-over'
}

function drawCell(ctx: CanvasRenderingContext2D, st: GeodeStage, gl: Glass, c: Cell, t: number): void {
  const lt = Math.max(0, t - GLASS_DROP_FROM - c.delay)
  const u = lt / (GLASS_DROP_TO - GLASS_DROP_FROM)
  if (u >= 1) return
  const dx = c.cx - gl.x
  const dy = c.cy - gl.y
  ctx.save()
  if (c.ring === 0) {
    // Miolo: voa na câmera (cresce, abre e gira).
    const s = 1 + 2.4 * u * u
    ctx.translate(c.cx + dx * 1.6 * u, c.cy + dy * 1.6 * u)
    ctx.rotate(c.spin * u)
    ctx.scale(s, s)
  } else {
    // Anel do meio: abre um pouco e cai.
    ctx.translate(c.cx + dx * 0.5 * u, c.cy + dy * 0.3 * u + 0.0025 * lt * lt * st.unit)
    ctx.rotate(c.spin * 0.6 * u)
  }
  ctx.translate(-c.cx, -c.cy)
  ctx.globalAlpha = 1 - prog(u, 0.55, 1)
  ctx.beginPath()
  tracePoly(ctx, c.pts)
  blitClipped(ctx, st, gl)
  ctx.restore()
}

/** A moldura de fora (tela com o furo): cai inteira, girando de leve. */
function drawFrame(ctx: CanvasRenderingContext2D, st: GeodeStage, gl: Glass, t: number): void {
  const lt = Math.max(0, t - GLASS_DROP_FROM - 120)
  const u = lt / (GLASS_DROP_TO - GLASS_DROP_FROM - 120)
  if (u >= 1) return
  ctx.save()
  ctx.translate(0, 0.0016 * lt * lt * st.unit)
  ctx.rotate(0.05 * u)
  ctx.globalAlpha = 1 - prog(u, 0.5, 1)
  ctx.beginPath()
  ctx.rect(-st.w, -st.h, st.w * 3, st.h * 3)
  if (gl.hole.length) tracePoly(ctx, gl.hole)
  ctx.save()
  ctx.clip('evenodd')
  if (gl.canvas) ctx.drawImage(gl.canvas, 0, 0, st.w, st.h)
  ctx.restore()
  ctx.restore()
}

export function drawGlass(
  ctx: CanvasRenderingContext2D,
  st: GeodeStage,
  gl: Glass,
  t: number,
  paint: PaintAt
): void {
  if (t < GEODE_IMPACT_MS || t >= GLASS_DROP_TO + 200) return
  freeze(gl, paint)
  if (glassDrop(t) <= 0) {
    if (gl.canvas) ctx.drawImage(gl.canvas, 0, 0, st.w, st.h)
    drawCracks(ctx, st, gl, glassRun(t))
  } else {
    drawFrame(ctx, st, gl, t)
    for (const c of gl.cells) drawCell(ctx, st, gl, c, t)
  }
  // O ponto do golpe: estrela de gelo.
  const flash = 1 - prog(t, GEODE_IMPACT_MS, GEODE_IMPACT_MS + 260)
  ctx.globalCompositeOperation = 'lighter'
  drawGlow(ctx, '#f0abfc', gl.x, gl.y, st.reach * 0.35 * (0.5 + flash), 0.8 * flash)
  ctx.globalCompositeOperation = 'source-over'
  sparkle(ctx, gl.x, gl.y, 90 * st.unit * flash, '#ffffff', flash, 0.3)
  ctx.globalAlpha = 1
}
