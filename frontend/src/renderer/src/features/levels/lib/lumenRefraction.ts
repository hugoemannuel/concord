import { drawGlow, hexA, prog, sparkle } from './sceneKit'
import { makeSprite, type Sprite } from './sceneSprite'
import type { LumenMesh } from './lumenMesh'
import type { LumenStage } from './lumenStage'
import { bladesAt, LUMEN_IMPACT_MS, MESH_CLOSE, meshGlowAt, REFRACT_FROM } from './lumenTimeline'

/**
 * Ato 2 do marco 70: o diamante parte a luz em lâminas de arco-íris que
 * varrem a tela e se cruzam (cada uma com a própria poeira brilhando); por
 * onde passam, os cortes da malha acendem. A cor de cada lâmina é um degradê
 * radial em coordenadas locais, criado uma vez.
 */

export const SPECTRUM = [
  '#ff4d6d',
  '#ff9f43',
  '#ffe066',
  '#5cff9d',
  '#4dd8ff',
  '#5b7cff',
  '#b86bff'
]
const BLADES = 10
const GROW_MS = 160

export interface Blades {
  ox: Float32Array
  oy: Float32Array
  a0: Float32Array
  /** Velocidade angular (rad/ms), com sinal: metade gira para cada lado. */
  w: Float32Array
  half: Float32Array
  start: Float32Array
  color: Uint8Array
  glow: CanvasGradient[]
  core: CanvasGradient[]
  dust: Sprite
  len: number
}

export interface Motes {
  x: Float32Array
  y: Float32Array
  a: Float32Array
  size: Float32Array
}

function paintDust(g: CanvasRenderingContext2D, len: number, hh: number, r: () => number): void {
  for (let i = 0; i < 260; i++) {
    const x = len * r() ** 1.4
    const y = (r() - 0.5) * 2 * hh * (r() * r())
    const fall = 1 - x / len
    g.globalAlpha = (0.25 + 0.75 * r()) * fall
    g.fillStyle = r() < 0.3 ? '#ffffff' : '#e0faff'
    const s = 0.6 + r() * (r() < 0.1 ? 3 : 1.4)
    g.fillRect(x, y - s / 2, s, s)
  }
  g.globalAlpha = 1
}

export function makeBlades(st: LumenStage, r: () => number, c0: CanvasRenderingContext2D): Blades {
  const len = st.reach * 1.35
  const make = (n: number, f: (i: number) => number): Float32Array =>
    Float32Array.from({ length: n }, (_, i) => f(i))
  const glow = SPECTRUM.map((c) => {
    const g = c0.createRadialGradient(0, 0, 0, 0, 0, len)
    g.addColorStop(0, hexA(c, 0.7))
    g.addColorStop(0.35, hexA(c, 0.28))
    g.addColorStop(1, hexA(c, 0))
    return g
  })
  const core = SPECTRUM.map((c) => {
    const g = c0.createRadialGradient(0, 0, 0, 0, 0, len)
    g.addColorStop(0, 'rgba(255,255,255,.95)')
    g.addColorStop(0.25, hexA(c, 0.9))
    g.addColorStop(1, hexA(c, 0))
    return g
  })
  const hh = 30 * st.unit
  return {
    ox: make(BLADES, () => (r() - 0.5) * st.gem * 0.5),
    oy: make(BLADES, () => (r() - 0.5) * st.gem * 0.5),
    a0: make(BLADES, (i) => (i / BLADES) * Math.PI * 2 + (r() - 0.5) * 0.5),
    w: make(BLADES, (i) => (i % 2 ? -1 : 1) * (0.0008 + r() * 0.0009)),
    half: make(BLADES, () => 0.008 + r() * 0.014),
    start: make(BLADES, (i) => REFRACT_FROM + ((i * 7) % BLADES) * 30),
    color: Uint8Array.from({ length: BLADES }, (_, i) => (i * 3) % SPECTRUM.length),
    glow,
    core,
    dust: makeSprite(0, -hh, len, hh * 2, 1, (g) => paintDust(g, len, hh, r)),
    len
  }
}

export const bladeAngle = (b: Blades, i: number, t: number): number =>
  b.a0[i] + b.w[i] * Math.max(0, t - b.start[i])

/**
 * Quando cada corte radial acende: a primeira passagem de uma lâmina pelo
 * ângulo dele. Os que nenhuma lâmina pega acendem quando a malha fecha.
 */
export function cutTimes(mesh: LumenMesh, b: Blades): Float32Array {
  const n = mesh.edgeAngle.length
  const out = new Float32Array(n).fill(MESH_CLOSE)
  const TAU = Math.PI * 2
  for (let e = 0; e < n; e++) {
    if (!mesh.edgeRadial[e]) continue
    for (let i = 0; i < b.a0.length; i++) {
      const diff = b.w[i] > 0 ? mesh.edgeAngle[e] - b.a0[i] : b.a0[i] - mesh.edgeAngle[e]
      const at = b.start[i] + (((diff % TAU) + TAU) % TAU) / Math.abs(b.w[i])
      if (at < out[e]) out[e] = at
    }
  }
  return out
}

export function makeMotes(st: LumenStage, n: number, r: () => number): Motes {
  const x = new Float32Array(n)
  const y = new Float32Array(n)
  const a = new Float32Array(n)
  const size = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    const ang = r() * Math.PI * 2
    const d = st.gem * 1.1 + r() * (st.reach - st.gem)
    x[i] = Math.cos(ang) * d
    y[i] = Math.sin(ang) * d
    a[i] = ang
    size[i] = (5 + r() * 7) * st.unit
  }
  return { x, y, a, size }
}

/** As lâminas, a partir do centro do diamante (o contexto já está em cx, ny). */
export function drawBlades(ctx: CanvasRenderingContext2D, b: Blades, t: number): void {
  const on = bladesAt(t)
  if (on <= 0) return
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < b.a0.length; i++) {
    const grow = prog(t, b.start[i], b.start[i] + 240)
    if (grow <= 0) continue
    const L = b.len * grow
    const flick = 0.85 + 0.15 * Math.sin(t * 0.02 + i * 1.7)
    ctx.save()
    ctx.translate(b.ox[i], b.oy[i])
    ctx.rotate(bladeAngle(b, i, t))
    const wide = Math.tan(b.half[i] * 4) * L
    const thin = Math.tan(b.half[i]) * L
    ctx.globalAlpha = 0.55 * on * flick
    ctx.fillStyle = b.glow[b.color[i]]
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(L, -wide)
    ctx.lineTo(L, wide)
    ctx.closePath()
    ctx.fill()
    ctx.globalAlpha = on * flick
    ctx.fillStyle = b.core[b.color[i]]
    ctx.beginPath()
    ctx.moveTo(0, -1)
    ctx.lineTo(L, -thin)
    ctx.lineTo(L, thin)
    ctx.lineTo(0, 1)
    ctx.closePath()
    ctx.fill()
    if (b.dust.canvas) {
      ctx.globalAlpha = 0.9 * on * (0.6 + 0.4 * Math.sin(t * 0.017 + i))
      ctx.drawImage(b.dust.canvas, 0, b.dust.y * grow, b.dust.w * grow, b.dust.h * grow)
    }
    ctx.restore()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

function edgeTo(ctx: CanvasRenderingContext2D, mesh: LumenMesh, e: number, part: number): void {
  const p = mesh.pts
  let a = mesh.edges[e * 2]
  let c = mesh.edges[e * 2 + 1]
  // Cresce do ponto de dentro para o de fora.
  if (p[a * 2] ** 2 + p[a * 2 + 1] ** 2 > p[c * 2] ** 2 + p[c * 2 + 1] ** 2) {
    const s = a
    a = c
    c = s
  }
  const ax = p[a * 2]
  const ay = p[a * 2 + 1]
  ctx.moveTo(ax, ay)
  ctx.lineTo(ax + (p[c * 2] - ax) * part, ay + (p[c * 2 + 1] - ay) * part)
}

/** Os cortes de luz: os radiais acendem com as lâminas, a malha toda fecha antes do impacto. */
export function drawCuts(
  ctx: CanvasRenderingContext2D,
  st: LumenStage,
  mesh: LumenMesh,
  lit: Float32Array,
  t: number
): void {
  if (t < REFRACT_FROM || t >= LUMEN_IMPACT_MS) return
  const close = meshGlowAt(t)
  const n = lit.length
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  // Já cortados (e, no fechamento, todos).
  ctx.beginPath()
  for (let e = 0; e < n; e++) if (close > 0 || t >= lit[e] + GROW_MS) edgeTo(ctx, mesh, e, 1)
  ctx.strokeStyle = '#67e8f9'
  ctx.lineWidth = 5 * st.unit
  ctx.globalAlpha = 0.16 + 0.3 * close
  ctx.stroke()
  ctx.strokeStyle = '#e0faff'
  ctx.lineWidth = 1.3 * st.unit
  ctx.globalAlpha = 0.5 + 0.5 * close
  ctx.stroke()
  // Os que a lâmina está cortando agora: brancos, com a ponta acesa.
  ctx.beginPath()
  for (let e = 0; e < n; e++) {
    if (t >= lit[e] && t < lit[e] + GROW_MS && close <= 0) {
      edgeTo(ctx, mesh, e, prog(t, lit[e], lit[e] + GROW_MS))
    }
  }
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 2.2 * st.unit
  ctx.globalAlpha = 1
  ctx.stroke()
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** Poeira solta no ar: acende quando uma lâmina passa por ela, na cor da lâmina. */
export function drawMotes(ctx: CanvasRenderingContext2D, m: Motes, b: Blades, t: number): void {
  const on = bladesAt(t)
  if (on <= 0) return
  const TAU = Math.PI * 2
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < m.x.length; i++) {
    let near = 0
    let color = 4
    for (let k = 0; k < b.a0.length; k++) {
      if (t < b.start[k]) continue
      const d = Math.abs(((((m.a[i] - bladeAngle(b, k, t)) % TAU) + TAU * 1.5) % TAU) - Math.PI)
      const v = 1 - Math.min(1, d / 0.09)
      if (v > near) {
        near = v
        color = b.color[k]
      }
    }
    const y = m.y[i] - (t - REFRACT_FROM) * 0.012
    const c = SPECTRUM[color]
    drawGlow(ctx, c, m.x[i], y, m.size[i] * (1 + 2 * near), (0.15 + 0.7 * near) * on)
    sparkle(
      ctx,
      m.x[i],
      y,
      m.size[i] * (0.4 + 1.3 * near),
      '#ffffff',
      (0.2 + near) * on,
      t * 0.003 + i
    )
  }
  ctx.globalCompositeOperation = 'source-over'
}
