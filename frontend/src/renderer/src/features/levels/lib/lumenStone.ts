import { drawGlow, easeOut, hexA, prog, sparkle } from './sceneKit'
import { makeSprite } from './sceneSprite'
import type { LumenStage } from './lumenStage'
import { chunkGone, CUTS, laserAt, REVEAL_AT, STONE_FROM, stoneAt } from './lumenTimeline'

/**
 * Ato 5 do marco 70: a pedra bruta no fim do túnel. É um anel de pedaços
 * em volta de um miolo; cada um dos três primeiros cortes é um laser que
 * cruza a tela ao longo de uma corda e solta o grupo de pedaços de fora dela
 * (com faíscas); o último corte (impacto 2) estoura o miolo e revela o 70.
 */

const RING = 10
/** Pedaços de fora soltos por cada um dos três primeiros cortes (contíguos). */
export const CUT_GROUPS = [
  [0, 1, 2],
  [3, 4, 5, 6],
  [7, 8, 9]
] as const
const SPARK_LIFE = 420

export interface Stone {
  /** Contorno e anel de dentro, relativos ao centro: [x0, y0…]. */
  outer: Float32Array
  inner: Float32Array
  /** Quando cada pedaço sai (os de fora por grupo, os do miolo no último corte). */
  cutOf: Float32Array
  spin: Float32Array
  /** Tom de cada pedaço (negativo escurece, positivo clareia): o facetado da pedra. */
  tone: Float32Array
  texture: CanvasPattern | string
  shade: CanvasGradient
  /** Faíscas: a que corte pertencem e para onde voam. */
  sparkCut: Uint8Array
  sparkU: Float32Array
  sparkVX: Float32Array
  sparkVY: Float32Array
}

function paintTexture(g: CanvasRenderingContext2D, size: number, r: () => number): void {
  g.fillStyle = '#4fa3b4'
  g.fillRect(0, 0, size, size)
  // Manchas leitosas e escuras (pedra fosca), depois rachaduras e pontos de brilho.
  for (let i = 0; i < 40; i++) {
    const rad = 8 + r() * 40
    const grad = g.createRadialGradient(0, 0, 0, 0, 0, rad)
    const c = r() < 0.5 ? '#d9f7fc' : '#123c48'
    grad.addColorStop(0, hexA(c, 0.12 * r() + 0.06))
    grad.addColorStop(1, hexA(c, 0))
    const x = r() * size
    const y = r() * size
    for (const [ox, oy] of [
      [0, 0],
      [size, 0],
      [0, size],
      [-size, 0],
      [0, -size]
    ]) {
      g.save()
      g.translate(x + ox, y + oy)
      g.fillStyle = grad
      g.fillRect(-rad, -rad, rad * 2, rad * 2)
      g.restore()
    }
  }
  g.lineWidth = 1.2
  for (let i = 0; i < 14; i++) {
    g.strokeStyle = r() < 0.5 ? 'rgba(10,50,62,.55)' : 'rgba(255,255,255,.45)'
    g.beginPath()
    let x = r() * size
    let y = r() * size
    g.moveTo(x, y)
    for (let k = 0; k < 4; k++) {
      x += (r() - 0.5) * 60
      y += (r() - 0.5) * 60
      g.lineTo(x, y)
    }
    g.stroke()
  }
  for (let i = 0; i < 50; i++) {
    g.fillStyle = 'rgba(255,255,255,.8)'
    g.fillRect(r() * size, r() * size, 1.5, 1.5)
  }
}

export function makeStone(
  st: LumenStage,
  sparks: number,
  r: () => number,
  c0: CanvasRenderingContext2D
): Stone {
  const outer = new Float32Array(RING * 2)
  const inner = new Float32Array(RING * 2)
  for (let i = 0; i < RING; i++) {
    const a = -Math.PI / 2 + (i / RING) * Math.PI * 2 + (i % 5 === 0 ? 0 : (r() - 0.5) * 0.4)
    // Pontas no alto e embaixo, lados chanfrados e tortos: silhueta de cristal bruto.
    const k = i % 5 === 0 ? 1.18 : 0.72 + r() * 0.34
    outer[i * 2] = Math.cos(a) * st.stoneX * k
    outer[i * 2 + 1] = Math.sin(a) * st.stoneY * k
    const b = a + (r() - 0.5) * 0.2
    inner[i * 2] = Math.cos(b) * st.stoneX * (0.6 + r() * 0.08)
    inner[i * 2 + 1] = Math.sin(b) * st.stoneY * (0.6 + r() * 0.08)
  }
  const cutOf = new Float32Array(RING * 2).fill(REVEAL_AT)
  CUT_GROUPS.forEach((group, c) => {
    for (const i of group) cutOf[i] = CUTS[c]
  })
  const tile = makeSprite(0, 0, 256, 256, 1, (g) => paintTexture(g, 256, r))
  const texture = (tile.canvas && c0.createPattern(tile.canvas, 'repeat')) || '#7fc6d3'
  const shade = c0.createRadialGradient(
    -st.stoneX * 0.4,
    -st.stoneY * 0.5,
    0,
    0,
    0,
    st.stoneX * 1.2
  )
  shade.addColorStop(0, 'rgba(255,255,255,.4)')
  shade.addColorStop(0.5, 'rgba(255,255,255,0)')
  shade.addColorStop(1, 'rgba(2,20,28,.55)')
  const make = (f: (i: number) => number): Float32Array =>
    Float32Array.from({ length: sparks }, (_, i) => f(i))
  return {
    outer,
    inner,
    cutOf,
    spin: Float32Array.from({ length: RING * 2 }, () => (r() - 0.5) * 2.4),
    tone: Float32Array.from({ length: RING * 2 }, (_, i) => (i % 2 ? -1 : 1) * (0.08 + r() * 0.22)),
    texture,
    shade,
    sparkCut: Uint8Array.from({ length: sparks }, (_, i) => i % CUT_GROUPS.length),
    sparkU: make(() => r()),
    sparkVX: make(() => (r() - 0.5) * 0.5),
    sparkVY: make(() => -0.15 - r() * 0.45)
  }
}

/** Caminho do pedaço `i` (0–9 os de fora, 10–19 o miolo). */
function chunkPath(ctx: CanvasRenderingContext2D, s: Stone, i: number): void {
  const j = i % RING
  const n = (j + 1) % RING
  ctx.beginPath()
  if (i < RING) {
    ctx.moveTo(s.outer[j * 2], s.outer[j * 2 + 1])
    ctx.lineTo(s.outer[n * 2], s.outer[n * 2 + 1])
    ctx.lineTo(s.inner[n * 2], s.inner[n * 2 + 1])
    ctx.lineTo(s.inner[j * 2], s.inner[j * 2 + 1])
  } else {
    ctx.moveTo(0, 0)
    ctx.lineTo(s.inner[j * 2], s.inner[j * 2 + 1])
    ctx.lineTo(s.inner[n * 2], s.inner[n * 2 + 1])
  }
  ctx.closePath()
}

function chunkCenter(s: Stone, i: number, out: { x: number; y: number }): void {
  const j = i % RING
  const n = (j + 1) % RING
  if (i < RING) {
    out.x = (s.outer[j * 2] + s.outer[n * 2] + s.inner[j * 2] + s.inner[n * 2]) / 4
    out.y = (s.outer[j * 2 + 1] + s.outer[n * 2 + 1] + s.inner[j * 2 + 1] + s.inner[n * 2 + 1]) / 4
  } else {
    out.x = (s.inner[j * 2] + s.inner[n * 2]) / 3
    out.y = (s.inner[j * 2 + 1] + s.inner[n * 2 + 1]) / 3
  }
}

const tmp = { x: 0, y: 0 }

/** A pedra (no centro do número, já transladado), pedaço por pedaço. */
export function drawStone(
  ctx: CanvasRenderingContext2D,
  st: LumenStage,
  s: Stone,
  t: number
): void {
  if (t < STONE_FROM || t > REVEAL_AT + 600) return
  const near = stoneAt(t)
  ctx.save()
  ctx.scale(0.1 + 0.9 * near, 0.1 + 0.9 * near)
  ctx.lineJoin = 'round'
  for (let i = 0; i < RING * 2; i++) {
    // O miolo estoura (rápido, para fora); os de fora caem soltos.
    const gone =
      i < RING ? chunkGone(t, s.cutOf[i]) : easeOut(prog(t, s.cutOf[i], s.cutOf[i] + 360))
    if (gone >= 1) continue
    chunkCenter(s, i, tmp)
    const len = Math.hypot(tmp.x, tmp.y) || 1
    const fly = gone * st.stoneX * (i < RING ? 1.4 : 3.2)
    ctx.save()
    ctx.translate(tmp.x + (tmp.x / len) * fly, tmp.y + (tmp.y / len) * fly)
    ctx.rotate(s.spin[i] * gone)
    ctx.scale(1 + 0.6 * gone, 1 + 0.6 * gone)
    ctx.translate(-tmp.x, -tmp.y)
    chunkPath(ctx, s, i)
    const a = Math.min(1, near * 2) * (i < RING ? 1 - gone : (1 - gone) ** 2)
    ctx.globalAlpha = a * 0.95
    ctx.fillStyle = s.texture
    ctx.fill()
    ctx.fillStyle = s.shade
    ctx.fill()
    ctx.globalAlpha = a * Math.abs(s.tone[i])
    ctx.fillStyle = s.tone[i] > 0 ? '#e0faff' : '#021820'
    ctx.fill()
    ctx.globalAlpha = a
    ctx.strokeStyle = '#e0faff'
    ctx.lineWidth = 1.6 * st.unit
    ctx.globalAlpha *= 0.8
    ctx.stroke()
    ctx.restore()
  }
  drawStoneLight(ctx, st, s, t, near)
  ctx.restore()
  ctx.globalAlpha = 1
}

/** Contorno aceso, a luz do número vazando de dentro e brilhos nas quinas. */
function drawStoneLight(
  ctx: CanvasRenderingContext2D,
  st: LumenStage,
  s: Stone,
  t: number,
  near: number
): void {
  const whole = 1 - prog(t, CUTS[0], CUTS[0] + 200)
  ctx.globalCompositeOperation = 'lighter'
  if (whole > 0) {
    ctx.beginPath()
    for (let i = 0; i < RING; i++) {
      if (i === 0) ctx.moveTo(s.outer[0], s.outer[1])
      else ctx.lineTo(s.outer[i * 2], s.outer[i * 2 + 1])
    }
    ctx.closePath()
    ctx.strokeStyle = '#67e8f9'
    ctx.lineWidth = 6 * st.unit
    ctx.globalAlpha = 0.35 * whole * near
    ctx.stroke()
  }
  const inside = prog(t, STONE_FROM, REVEAL_AT) * (1 - prog(t, REVEAL_AT, REVEAL_AT + 160))
  drawGlow(ctx, '#a5f3fc', 0, 0, st.stoneX * (0.6 + 0.4 * inside), (0.15 + 0.35 * inside) * near)
  for (let i = 0; i < RING; i++) {
    if (chunkGone(t, s.cutOf[i]) > 0) continue
    const tw = Math.sin(t * 0.009 + i * 2.1)
    if (tw < 0.4) continue
    sparkle(
      ctx,
      s.outer[i * 2],
      s.outer[i * 2 + 1],
      16 * st.unit * tw * near,
      '#ffffff',
      tw,
      t * 0.003
    )
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** Pontos da corda de um corte (do anel de dentro: início e fim do grupo). */
function chordEnds(s: Stone, c: number): [number, number, number, number] {
  const g = CUT_GROUPS[c]
  const a = g[0]
  const b = (g[g.length - 1] + 1) % RING
  return [s.inner[a * 2], s.inner[a * 2 + 1], s.inner[b * 2], s.inner[b * 2 + 1]]
}

/** Os lasers dos cortes (cruzam a tela ao longo da corda) e o ponto que corta. */
export function drawLasers(
  ctx: CanvasRenderingContext2D,
  st: LumenStage,
  s: Stone,
  t: number
): void {
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  for (let c = 0; c < CUT_GROUPS.length; c++) {
    const { run, alpha } = laserAt(t, CUTS[c])
    if (alpha <= 0) continue
    const [ax, ay, bx, by] = chordEnds(s, c)
    const dx = bx - ax
    const dy = by - ay
    const ext = (st.reach * 2) / (Math.hypot(dx, dy) || 1)
    ctx.beginPath()
    ctx.moveTo(ax - dx * ext, ay - dy * ext)
    ctx.lineTo(bx + dx * ext, by + dy * ext)
    ctx.strokeStyle = '#67e8f9'
    ctx.lineWidth = 9 * st.unit
    ctx.globalAlpha = 0.35 * alpha
    ctx.stroke()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 2.2 * st.unit
    ctx.globalAlpha = alpha
    ctx.stroke()
    const x = ax + dx * run
    const y = ay + dy * run
    drawGlow(ctx, '#fde68a', x, y, 46 * st.unit, alpha)
    sparkle(ctx, x, y, 30 * st.unit, '#ffffff', alpha, t * 0.01)
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

const SPARK_COLORS = ['#ffffff', '#fde68a', '#a5f3fc']

/** Faíscas que saltam do ponto de corte, com gravidade (riscos curtos). */
export function drawSparks(
  ctx: CanvasRenderingContext2D,
  st: LumenStage,
  s: Stone,
  t: number
): void {
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  ctx.lineWidth = 3 * st.unit
  for (let i = 0; i < s.sparkU.length; i++) {
    const c = s.sparkCut[i]
    const born = CUTS[c] - 110 + s.sparkU[i] * 110
    const lt = t - born
    if (lt < 0 || lt > SPARK_LIFE) continue
    const [ax, ay, bx, by] = chordEnds(s, c)
    const x0 = ax + (bx - ax) * s.sparkU[i]
    const y0 = ay + (by - ay) * s.sparkU[i]
    const g = 0.0012 * st.unit
    const vx = s.sparkVX[i] * st.unit
    const vy = s.sparkVY[i] * st.unit
    const x = x0 + vx * lt
    const y = y0 + vy * lt + g * lt * lt
    const tail = 40
    const a = 1 - prog(lt, SPARK_LIFE * 0.5, SPARK_LIFE)
    ctx.strokeStyle = SPARK_COLORS[i % 3]
    ctx.globalAlpha = a
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x - vx * tail, y - (vy + 2 * g * lt) * tail)
    ctx.stroke()
    drawGlow(ctx, SPARK_COLORS[i % 3], x, y, 9 * st.unit, a)
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
