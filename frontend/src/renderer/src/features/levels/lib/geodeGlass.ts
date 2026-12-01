import { makeCrackNet, traceNet, type CrackNet } from './geodeCracks'
import { traceChords, wedgeCells, type Cell, type Chord } from './geodeShatter'
import type { GeodeStage } from './geodeStage'
import { GEODE_IMPACT_MS, glassDrop, GLASS_DROP_FROM, GLASS_DROP_TO, glassRun } from './geodeTimeline'
import { drawGlow, prog, sparkle } from './sceneKit'

/**
 * O soco do colosso racha a tela do marco 50 como vidro: o quadro do impacto
 * fica congelado num canvas (pintado uma vez), linhas longas e tortas correm
 * do ponto do golpe e se ramificam, com trincas miúdas em volta do ponto; os
 * cacos (pedaços daquela imagem) soltam: as lascas pequenas de perto voam na
 * câmera e os cacos grandes de longe caem, mostrando o monólito atrás.
 */

/** Resolução do quadro congelado em relação ao canvas da cena. */
const FROZEN_RES = 0.6
/** Trincas miúdas em volta do ponto do golpe. */
const MICRO = 26

/** Pinta a cena num instante (para congelar o quadro do impacto). */
export type PaintAt = (g: CanvasRenderingContext2D, t: number) => void

export interface Glass {
  canvas: HTMLCanvasElement | null
  g: CanvasRenderingContext2D | null
  painted: boolean
  /** As rachaduras já foram pintadas no quadro congelado (vão junto com os cacos). */
  baked: boolean
  scale: number
  net: CrackNet
  cells: Cell[]
  chords: Chord[]
  /** Trincas miúdas: x0, y0, x1, y1. */
  micro: Float32Array
  x: number
  y: number
}

function microCracks(st: GeodeStage, x: number, y: number, reach: number, r: () => number): Float32Array {
  const out = new Float32Array(MICRO * 4)
  for (let i = 0; i < MICRO; i++) {
    const a = r() * Math.PI * 2
    const d = reach * (0.01 + r() * 0.08)
    const x0 = x + Math.cos(a) * d
    const y0 = y + Math.sin(a) * d
    const b = a + (r() - 0.5) * 2.2
    const len = (8 + r() * 26) * st.unit
    out.set([x0, y0, x0 + Math.cos(b) * len, y0 + Math.sin(b) * len], i * 4)
  }
  return out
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
    { ox: x, oy: y, mains, branches: 2, reach, step: 30 * st.unit, wobble: 0.55 },
    r
  )
  const { cells, chords } = wedgeCells(net, reach * 0.05, reach * 0.14, r)
  const cw = (c0.canvas && c0.canvas.width) || st.w
  const ch = (c0.canvas && c0.canvas.height) || st.h
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(cw * FROZEN_RES))
  canvas.height = Math.max(1, Math.round(ch * FROZEN_RES))
  const g = canvas.getContext('2d')
  // Com poucas partículas não há cacos: a imagem inteira cai como uma peça só.
  const many = n >= 6
  return {
    canvas: g ? canvas : null,
    g,
    painted: false,
    baked: false,
    scale: (cw * FROZEN_RES) / st.w,
    net,
    cells: many ? cells : [],
    chords: many ? chords : [],
    micro: microCracks(st, x, y, reach, r),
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

/** As rachaduras: fio escuro, halo magenta e o fio de gelo. */
function drawCracks(ctx: CanvasRenderingContext2D, st: GeodeStage, gl: Glass, run: number): void {
  const front = run * gl.net.far
  traceNet(ctx, gl.net, front)
  if (run >= 0.35) traceChords(ctx, gl.chords)
  const m = gl.micro
  const k = Math.min(1, run * 3)
  for (let i = 0; i < m.length; i += 4) {
    ctx.moveTo(m[i], m[i + 1])
    ctx.lineTo(m[i] + (m[i + 2] - m[i]) * k, m[i + 1] + (m[i + 3] - m[i + 1]) * k)
  }
  ctx.lineJoin = 'miter'
  ctx.strokeStyle = '#05010a'
  ctx.globalAlpha = 0.7
  ctx.lineWidth = 3 * st.unit
  ctx.stroke()
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = '#db2777'
  ctx.globalAlpha = 0.45
  ctx.lineWidth = 6 * st.unit
  ctx.stroke()
  ctx.strokeStyle = '#f0f9ff'
  ctx.globalAlpha = 1
  ctx.lineWidth = 1.2 * st.unit
  ctx.stroke()
  ctx.globalCompositeOperation = 'source-over'
}

/** Pinta as rachaduras inteiras no quadro congelado (uma vez, quando os cacos soltam). */
function bake(gl: Glass, st: GeodeStage): void {
  if (gl.baked || !gl.g) return
  gl.g.setTransform(gl.scale, 0, 0, gl.scale, 0, 0)
  drawCracks(gl.g, st, gl, 1)
  gl.g.globalAlpha = 1
  gl.baked = true
}

function tracePoly(ctx: CanvasRenderingContext2D, pts: Float32Array): void {
  ctx.beginPath()
  ctx.moveTo(pts[0], pts[1])
  for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1])
  ctx.closePath()
}

function drawCell(ctx: CanvasRenderingContext2D, st: GeodeStage, gl: Glass, c: Cell, t: number): void {
  const lt = Math.max(0, t - GLASS_DROP_FROM - c.delay)
  const u = lt / (GLASS_DROP_TO - GLASS_DROP_FROM)
  if (u >= 1) return
  const dx = c.cx - gl.x
  const dy = c.cy - gl.y
  ctx.save()
  if (c.ring === 0) {
    // Lasca de perto: voa na câmera (cresce, abre e gira rápido).
    const s = 1 + 3 * u * u
    ctx.translate(c.cx + dx * 2.5 * u, c.cy + dy * 2.5 * u)
    ctx.rotate(c.spin * 1.6 * u)
    ctx.scale(s, s)
  } else {
    // Caco grande: solta, abre um pouco e cai girando devagar.
    ctx.translate(c.cx + dx * 0.25 * u, c.cy + dy * 0.15 * u + 0.0028 * lt * lt * st.unit)
    ctx.rotate(c.spin * 0.35 * u)
  }
  ctx.translate(-c.cx, -c.cy)
  ctx.globalAlpha = 1 - prog(u, 0.6, 1)
  tracePoly(ctx, c.pts)
  ctx.save()
  ctx.clip()
  if (gl.canvas) ctx.drawImage(gl.canvas, 0, 0, st.w, st.h)
  ctx.restore()
  // Aresta do caco: gelo com um fio rosa.
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = '#e0f2fe'
  ctx.lineWidth = 2.2 * st.unit
  ctx.stroke()
  ctx.globalCompositeOperation = 'source-over'
  ctx.restore()
}

/** Sem cacos (orçamento mínimo): a imagem inteira cai. */
function drawWhole(ctx: CanvasRenderingContext2D, st: GeodeStage, gl: Glass, t: number): void {
  const lt = Math.max(0, t - GLASS_DROP_FROM)
  ctx.save()
  ctx.translate(0, 0.0016 * lt * lt * st.unit)
  ctx.globalAlpha = 1 - glassDrop(t)
  if (gl.canvas) ctx.drawImage(gl.canvas, 0, 0, st.w, st.h)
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
    bake(gl, st)
    if (!gl.cells.length) drawWhole(ctx, st, gl, t)
    for (const c of gl.cells) drawCell(ctx, st, gl, c, t)
  }
  // O ponto do golpe: estrela de gelo e o clarão rosa.
  const flash = 1 - prog(t, GEODE_IMPACT_MS, GEODE_IMPACT_MS + 260)
  ctx.globalCompositeOperation = 'lighter'
  drawGlow(ctx, '#ec4899', gl.x, gl.y, st.reach * 0.35 * (0.5 + flash), 0.8 * flash)
  ctx.globalCompositeOperation = 'source-over'
  sparkle(ctx, gl.x, gl.y, 90 * st.unit * flash, '#ffffff', flash, 0.3)
  ctx.globalAlpha = 1
}
