import { makeCrackNet, traceNet, traceSlab, type CrackNet } from './geodeCracks'
import type { GeodeStage } from './geodeStage'
import {
  collapseAt,
  COLLAPSE_FROM,
  COLLAPSE_TO,
  crackRun,
  CRACK_TO,
  tremorAt
} from './geodeTimeline'
import { drawGlow, prog } from './sceneKit'
import { makeSprite, type Sprite } from './sceneSprite'

/**
 * Ato 1 do marco 50: o chão escuro visto de cima treme, as fendas roxas
 * correm a partir do meio, a luz violeta vaza, pedrinhas saltam com poeira;
 * depois o chão cede em lajes que se abrem para fora enquanto a câmera
 * mergulha no buraco aceso.
 */

/**
 * Onde as fendas nascem (fração da tela), quantas principais e quando correm.
 * A primeira é a do meio, que define as lajes do desabamento: nasce por último
 * e encontra as outras duas.
 */
const ORIGINS = [
  { x: 0.5, y: 0.52, mains: 6, branches: 1, from: 300, to: 620 },
  { x: 0.22, y: 0.3, mains: 3, branches: 2, from: 40, to: 470 },
  { x: 0.8, y: 0.72, mains: 3, branches: 2, from: 150, to: 560 }
] as const
const PEBBLE_LIFE = 520

export interface Rift {
  ground: Sprite
  /** Redes de fendas (a primeira é a das lajes). */
  nets: CrackNet[]
  /** Pontos de luz vazando (x, y, quando acendem). */
  leaks: Float32Array
  /** Pedrinhas: x, y, quando saltam, tamanho, giro. */
  pebbles: Float32Array
  pebble: Sprite
  /** Buraco aceso que aparece embaixo das lajes. */
  pit: CanvasGradient
  /** Luz que sobe do meio das fendas. */
  bloom: CanvasGradient
  ox: number
  oy: number
}

function paintGround(g: CanvasRenderingContext2D, st: GeodeStage, r: () => number): void {
  const base = g.createRadialGradient(st.cx, st.h * 0.5, 0, st.cx, st.h * 0.5, st.reach)
  base.addColorStop(0, '#221a2c')
  base.addColorStop(0.6, '#15111b')
  base.addColorStop(1, '#09070c')
  g.fillStyle = base
  g.fillRect(0, 0, st.w, st.h)
  // Pedras e manchas do chão (claras e escuras), depois o granulado.
  const tones = ['#2a2233', '#0d0a11', '#302538', '#100c15', '#1f1726']
  for (let i = 0; i < 320; i++) {
    const x = r() * st.w
    const y = r() * st.h
    const s = (5 + r() * 24) * st.unit
    g.globalAlpha = 0.18 + r() * 0.3
    g.fillStyle = tones[i % tones.length]
    g.beginPath()
    g.ellipse(x, y, s, s * (0.4 + r() * 0.5), r() * Math.PI, 0, Math.PI * 2)
    g.fill()
  }
  for (let i = 0; i < 2600; i++) {
    g.globalAlpha = 0.1 + r() * 0.35
    g.fillStyle = i % 9 === 0 ? '#6b4a8a' : i % 2 ? '#3a3045' : '#050407'
    const s = 0.8 + r() * 2.2
    g.fillRect(r() * st.w, r() * st.h, s, s)
  }
  g.globalAlpha = 1
}

function paintPebble(g: CanvasRenderingContext2D, s: number): void {
  g.fillStyle = '#2b2333'
  g.beginPath()
  g.moveTo(-s, -s * 0.3)
  g.lineTo(-s * 0.3, -s)
  g.lineTo(s * 0.8, -s * 0.6)
  g.lineTo(s, s * 0.4)
  g.lineTo(s * 0.1, s)
  g.lineTo(-s * 0.8, s * 0.6)
  g.closePath()
  g.fill()
  g.strokeStyle = '#c084fc'
  g.lineWidth = s * 0.22
  g.beginPath()
  g.moveTo(-s * 0.3, -s)
  g.lineTo(s * 0.8, -s * 0.6)
  g.lineTo(s, s * 0.4)
  g.stroke()
}

/** Um ponto da rede `i % 3` e quando a fenda chega nele: escreve x, y, instante em `out`. */
function pickPoint(nets: CrackNet[], i: number, r: () => number, out: Float32Array, at: number): void {
  const k = i % nets.length
  const net = nets[k]
  const p = Math.floor(r() * (net.pts.length / 3))
  out[at] = net.pts[p * 3]
  out[at + 1] = net.pts[p * 3 + 1]
  out[at + 2] = ORIGINS[k].from + (net.pts[p * 3 + 2] / net.far) * (ORIGINS[k].to - ORIGINS[k].from)
}

export function makeRift(
  st: GeodeStage,
  n: number,
  r: () => number,
  c0: CanvasRenderingContext2D
): Rift {
  const ox = st.cx + (r() - 0.5) * st.w * 0.06
  const oy = st.h * 0.52
  const nets = ORIGINS.map((o, i) => {
    const x = i ? st.w * o.x : ox
    const y = i ? st.h * o.y : oy
    const reach = i ? st.reach * 0.8 : st.reach
    return makeCrackNet({ ox: x, oy: y, mains: o.mains, branches: o.branches, reach, step: 22 * st.unit, wobble: 1.2 }, r)
  })
  const leaks = new Float32Array(16 * 3)
  for (let i = 0; i < 16; i++) pickPoint(nets, i, r, leaks, i * 3)
  const pebbles = new Float32Array(n * 5)
  for (let i = 0; i < n; i++) {
    pickPoint(nets, i, r, pebbles, i * 5)
    pebbles[i * 5] += (r() - 0.5) * 30 * st.unit
    pebbles[i * 5 + 1] += (r() - 0.5) * 30 * st.unit
    pebbles[i * 5 + 2] += r() * 80
    pebbles[i * 5 + 3] = 0.6 + r() * 0.8
    pebbles[i * 5 + 4] = (r() - 0.5) * 0.03
  }
  const pit = c0.createRadialGradient(ox, oy, 0, ox, oy, st.reach)
  pit.addColorStop(0, '#fdf4ff')
  pit.addColorStop(0.12, '#f0abfc')
  pit.addColorStop(0.35, '#a855f7')
  pit.addColorStop(0.7, '#4c1d95')
  pit.addColorStop(1, '#1e0b3a')
  const bloom = c0.createRadialGradient(ox, oy, 0, ox, oy, st.reach * 0.6)
  bloom.addColorStop(0, 'rgba(232,121,249,.55)')
  bloom.addColorStop(0.3, 'rgba(168,85,247,.22)')
  bloom.addColorStop(1, 'rgba(76,29,149,0)')
  const ps = 9 * st.unit
  return {
    ground: makeSprite(0, 0, st.w, st.h, 0.5, (g) => paintGround(g, st, r)),
    nets,
    leaks,
    pebbles,
    pebble: makeSprite(-ps * 1.3, -ps * 1.3, ps * 2.6, ps * 2.6, 1, (g) => paintPebble(g, ps)),
    pit,
    bloom,
    ox,
    oy
  }
}

/** Faixas de distância das fendas: perto da origem são mais largas. */
const BANDS = [
  { from: 0, to: 0.22, w: 1.7 },
  { from: 0.2, to: 0.55, w: 1 },
  { from: 0.53, to: 2, w: 0.55 }
] as const

/** Uma faixa das fendas: borda escura da pedra, halo somado, corpo violeta e o fio branco-rosa. */
function strokeBand(
  ctx: CanvasRenderingContext2D,
  u: number,
  open: number,
  alpha: number
): void {
  ctx.globalCompositeOperation = 'source-over'
  ctx.strokeStyle = '#030104'
  ctx.globalAlpha = 0.7 * alpha
  ctx.lineWidth = (6 + 8 * open) * u
  ctx.stroke()
  ctx.globalCompositeOperation = 'lighter'
  ctx.strokeStyle = '#7e22ce'
  ctx.globalAlpha = 0.3 * alpha
  ctx.lineWidth = (16 + 18 * open) * u
  ctx.stroke()
  ctx.strokeStyle = '#ec4899'
  ctx.globalAlpha = 0.8 * alpha
  ctx.lineWidth = (2.6 + 4 * open) * u
  ctx.stroke()
  ctx.strokeStyle = '#fff1f9'
  ctx.globalAlpha = alpha
  ctx.lineWidth = (0.9 + 1.6 * open) * u
  ctx.stroke()
  ctx.globalCompositeOperation = 'source-over'
}

function drawCracks(
  ctx: CanvasRenderingContext2D,
  st: GeodeStage,
  rift: Rift,
  t: number,
  open: number,
  alpha: number
): void {
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  for (let i = 0; i < rift.nets.length; i++) {
    const net = rift.nets[i]
    const front = crackRun(t, ORIGINS[i].from, ORIGINS[i].to) * net.far
    for (const b of BANDS) {
      if (front <= b.from * net.far) break
      traceNet(ctx, net, Math.min(front, b.to * net.far), b.from * net.far)
      strokeBand(ctx, st.unit * b.w, open, alpha)
    }
  }
}

function drawLeaks(ctx: CanvasRenderingContext2D, st: GeodeStage, rift: Rift, t: number): void {
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < rift.leaks.length; i += 3) {
    if (rift.leaks[i + 2] > t) continue
    const flick = 0.6 + 0.4 * Math.sin(t * 0.03 + i)
    const color = i % 2 ? '#a855f7' : '#e879f9'
    drawGlow(ctx, color, rift.leaks[i], rift.leaks[i + 1], (40 + (i % 5) * 12) * st.unit, 0.5 * flick)
  }
  ctx.globalAlpha = crackRun(t, ORIGINS[0].from - 80, ORIGINS[0].to)
  ctx.fillStyle = rift.bloom
  ctx.fillRect(0, 0, st.w, st.h)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** Pedrinhas saltando (de cima: crescem e voltam) com a sombra e um sopro de poeira. */
function drawPebbles(ctx: CanvasRenderingContext2D, st: GeodeStage, rift: Rift, t: number): void {
  const p = rift.pebbles
  for (let i = 0; i < p.length; i += 5) {
    const u = (t - p[i + 2]) / PEBBLE_LIFE
    if (u <= 0 || u >= 1) continue
    const hop = Math.sin(u * Math.PI)
    const x = p[i] + (p[i] - rift.ox) * 0.12 * u
    const y = p[i + 1] + (p[i + 1] - rift.oy) * 0.12 * u
    drawGlow(ctx, '#6b5a7a', p[i], p[i + 1], (20 + 50 * u) * st.unit, 0.4 * (1 - u))
    ctx.globalAlpha = 0.5 * (1 - hop * 0.5)
    ctx.fillStyle = '#000000'
    ctx.beginPath()
    ctx.arc(x + hop * 14 * st.unit, y + hop * 18 * st.unit, 8 * st.unit * p[i + 3], 0, Math.PI * 2)
    ctx.fill()
    ctx.save()
    ctx.translate(x, y - hop * 10 * st.unit)
    ctx.rotate(p[i + 4] * (t - p[i + 2]))
    ctx.scale(p[i + 3] * (1 + hop * 0.9), p[i + 3] * (1 + hop * 0.9))
    ctx.globalAlpha = 1
    if (rift.pebble.canvas) ctx.drawImage(rift.pebble.canvas, rift.pebble.x, rift.pebble.y, rift.pebble.w, rift.pebble.h)
    ctx.restore()
  }
  ctx.globalAlpha = 1
}

/**
 * As lajes do chão: antes de ceder sobem e descem (a luz vaza pelas frestas);
 * depois cada uma se afasta do buraco, gira, cresce (a câmera desce) e escurece.
 */
function drawSlabs(ctx: CanvasRenderingContext2D, st: GeodeStage, rift: Rift, c: number, bob: number, t: number): void {
  ctx.fillStyle = rift.pit
  ctx.fillRect(0, 0, st.w, st.h)
  const net = rift.nets[0]
  for (let m = 0; m < net.mains; m++) {
    // Direção da laje: entre a ponta desta principal e a da seguinte.
    const a = net.cracks[m * 2] + 6
    const b = net.cracks[((m + 1) % net.mains) * 2] + 6
    const dx = net.pts[a * 3] + net.pts[b * 3] - 2 * rift.ox
    const dy = net.pts[a * 3 + 1] + net.pts[b * 3 + 1] - 2 * rift.oy
    const len = Math.max(1, Math.hypot(dx, dy))
    const push = c * st.reach * 0.55
    const wave = Math.sin(t * 0.035 + m * 1.9)
    ctx.save()
    ctx.translate(rift.ox + (dx / len) * push, rift.oy + (dy / len) * push + wave * bob * 5 * st.unit)
    ctx.rotate((m % 2 ? 1 : -1) * c * 0.35)
    ctx.scale(1 + c * 0.9, 1 + c * 0.9)
    ctx.translate(-rift.ox, -rift.oy)
    traceSlab(ctx, net, m)
    ctx.save()
    ctx.clip()
    if (rift.ground.canvas) ctx.drawImage(rift.ground.canvas, 0, 0, st.w, st.h)
    // Escurece ao cair; antes, a laje que afunda escurece e a que sobe clareia.
    ctx.globalAlpha = c * 0.6 + Math.max(0, wave) * bob * 0.25
    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, st.w, st.h)
    ctx.restore()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = '#ec4899'
    ctx.globalAlpha = 0.9 * (1 - c) * (c > 0 ? 1 : bob)
    ctx.lineWidth = 5 * st.unit
    ctx.stroke()
    ctx.globalCompositeOperation = 'source-over'
    ctx.restore()
  }
  ctx.globalAlpha = 1
}

export function drawRift(ctx: CanvasRenderingContext2D, st: GeodeStage, rift: Rift, t: number): void {
  if (t > COLLAPSE_TO + 140) return
  const open = tremorAt(t) + prog(t, CRACK_TO, COLLAPSE_FROM)
  const c = collapseAt(t)
  // As lajes começam a balançar quando as fendas do meio as soltam.
  const bob = prog(t, ORIGINS[0].from + 60, ORIGINS[0].to) * tremorAt(t)
  if (bob <= 0 && c <= 0) {
    if (rift.ground.canvas) ctx.drawImage(rift.ground.canvas, 0, 0, st.w, st.h)
  } else {
    drawSlabs(ctx, st, rift, c, bob, t)
  }
  if (c < 1) drawCracks(ctx, st, rift, t, Math.min(1.5, open), 1 - c)
  drawLeaks(ctx, st, rift, t)
  if (t < COLLAPSE_TO) drawPebbles(ctx, st, rift, t)
}
