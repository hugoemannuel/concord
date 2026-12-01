import { hexA } from './sceneKit'
import { bloom, EMBER, HOT, INDIGO, ORANGE, PALE, type VoidArt } from './voidArt'
import type { Motes } from './voidMotes'
import type { VoidStage } from './voidStage'
import { invertAt, pointBurstAt, TUNNEL_FROM, tunnelAt, WHITE_HOLE_MS } from './voidTimeline'

/**
 * O buraco de minhoca do marco 80: paredes de luz dobrada (riscos em 3D que
 * correm pela parede do tubo em espiral, mais faixas largas de brilho), a
 * malha do espaço-tempo virada tubo (linhas em espiral e arcos partidos
 * vindo na direção da câmera), as estrelas esticadas em riscos longos e as
 * cores se invertendo em pulsos. A saída cresce até o branco do buraco branco.
 * Os riscos da parede também servem para a queda (tudo estica para o centro).
 */

const RINGS = 12
const LONGS = 10
const CLOUDS = 12
const WALLS = 150
const DEPTH = 9
const WALL_COLORS = ['#ffffff', PALE, INDIGO, ORANGE, '#fde7c4', PALE, '#c7d2fe', EMBER] as const

export interface Tunnel {
  /** Riscos da parede: ângulo, fase, comprimento, raio relativo, largura, cor. */
  wa: Float32Array
  wz: Float32Array
  wl: Float32Array
  wr: Float32Array
  ww: Float32Array
  wc: Uint8Array
  /** Arcos partidos e faixas: começo e tamanho de cada um. */
  arcA: Float32Array
  arcL: Float32Array
  back: CanvasGradient
}

export function makeTunnel(st: VoidStage, r: () => number, c0: CanvasRenderingContext2D): Tunnel {
  const f = (n: number): Float32Array => new Float32Array(n)
  const tn: Tunnel = {
    wa: f(WALLS),
    wz: f(WALLS),
    wl: f(WALLS),
    wr: f(WALLS),
    ww: f(WALLS),
    wc: new Uint8Array(WALLS),
    arcA: f(RINGS),
    arcL: f(RINGS),
    back: c0.createRadialGradient(0, 0, 0, 0, 0, st.reach)
  }
  for (let i = 0; i < WALLS; i++) {
    tn.wa[i] = r() * Math.PI * 2
    tn.wz[i] = r()
    tn.wl[i] = 0.3 + r() ** 2 * 2.2
    tn.wr[i] = 0.75 + r() * 0.5
    tn.ww[i] = (0.5 + r() * 1.8) * st.unit
    tn.wc[i] = Math.floor(r() * WALL_COLORS.length)
  }
  for (let i = 0; i < RINGS; i++) {
    tn.arcA[i] = r() * Math.PI * 2
    tn.arcL[i] = Math.PI * (0.45 + r() * 0.95)
  }
  tn.back.addColorStop(0, hexA('#ffffff', 1))
  tn.back.addColorStop(0.025, hexA(PALE, 0.9))
  tn.back.addColorStop(0.09, hexA('#0c0826', 1))
  tn.back.addColorStop(0.4, hexA('#1a1150', 1))
  tn.back.addColorStop(0.75, hexA('#130d3d', 1))
  tn.back.addColorStop(1, hexA('#0b0826', 1))
  return tn
}

/** Ponto de fuga: passeia em volta do centro (o túnel faz curvas). */
function vanish(st: VoidStage, t: number, out: Float32Array): void {
  const lt = t - TUNNEL_FROM
  out[0] = st.cx + Math.sin(lt * 0.0021) * st.w * 0.07
  out[1] = st.ny + Math.sin(lt * 0.0017 + 1) * st.h * 0.05
}

const vp = new Float32Array(2)

/** Raio na tela de um ponto da parede a profundidade `z`. */
const wallR = (st: VoidStage, z: number): number => (st.reach * 0.3) / z

/** Torção do tubo: espiral logarítmica que gira com o tempo. */
const twist = (z: number, spin: number): number => 1.15 * Math.log(z) + spin

const Z0 = 0.22
const LOG_SPAN = Math.log(DEPTH / Z0)
const frac = (v: number): number => v - Math.floor(v)

/**
 * Profundidade de quem está na fase `phase` (0–1) depois de andar `move`: o
 * caminho é em escala log (acelera chegando perto, como numa viagem de
 * verdade) e as peças ficam espalhadas pela tela toda. `fade` some nas pontas.
 */
function depth(phase: number, move: number, out: Float32Array): void {
  const f = frac(phase + move)
  out[0] = Z0 * Math.exp(LOG_SPAN * (1 - f))
  out[1] = Math.min(1, f / 0.15) * Math.min(1, (1 - f) / 0.08)
}

const dz = new Float32Array(2)

/**
 * Riscos de luz correndo pela parede de um tubo centrado em (x, y): perto da
 * câmera são compridos e grossos, no fundo viram traços curtos.
 */
export function drawWallStreaks(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  tn: Tunnel,
  x: number,
  y: number,
  move: number,
  spin: number,
  alpha: number
): void {
  if (alpha <= 0.002) return
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  for (let i = 0; i < WALLS; i++) {
    depth(tn.wz[i], move * (0.8 + tn.wz[i] * 0.4), dz)
    const z = dz[0]
    const z2 = z * (1.25 + tn.wl[i] * 0.5)
    const zm = (z + z2) / 2
    const k = tn.wr[i]
    ctx.globalAlpha = alpha * dz[1]
    ctx.strokeStyle = WALL_COLORS[tn.wc[i]]
    ctx.lineWidth = tn.ww[i] * Math.min(4, 1.3 / Math.sqrt(z))
    const a1 = tn.wa[i] + twist(z, spin)
    const am = tn.wa[i] + twist(zm, spin)
    const a2 = tn.wa[i] + twist(z2, spin)
    const r1 = wallR(st, z) * k
    const rm = wallR(st, zm) * k
    const r2 = wallR(st, z2) * k
    ctx.beginPath()
    ctx.moveTo(x + Math.cos(a1) * r1, y + Math.sin(a1) * r1)
    ctx.quadraticCurveTo(
      x + Math.cos(am) * rm * 1.02,
      y + Math.sin(am) * rm * 1.02,
      x + Math.cos(a2) * r2,
      y + Math.sin(a2) * r2
    )
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** Nuvens de luz grudadas na parede (a luz dobrada), passando pela câmera. */
function drawClouds(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  art: VoidArt,
  tn: Tunnel,
  move: number,
  spin: number
): void {
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < CLOUDS; i++) {
    depth(i / CLOUDS + tn.arcA[i] * 0.01, move * 0.7, dz)
    const rad = wallR(st, dz[0])
    const a = tn.arcA[i] + twist(dz[0], spin) * 0.8
    const sp = i % 3 === 0 ? art.hot : i % 3 === 1 ? art.pale : art.indigo
    bloom(ctx, sp, vp[0] + Math.cos(a) * rad, vp[1] + Math.sin(a) * rad, rad * 0.75, 0.22 * dz[1])
  }
}

/** A malha virada tubo: arcos partidos vindo na direção da câmera e linhas em espiral. */
function drawMesh(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  tn: Tunnel,
  move: number,
  spin: number
): void {
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  for (let i = 0; i < RINGS; i++) {
    depth(i / RINGS, move, dz)
    const z = dz[0]
    ctx.globalAlpha = dz[1] * 0.75
    ctx.strokeStyle = i % 4 === 0 ? ORANGE : i % 4 === 2 ? '#ffffff' : PALE
    ctx.lineWidth = Math.max(0.8, (2.4 * st.unit) / Math.sqrt(z))
    const a = tn.arcA[i] + twist(z, spin)
    ctx.beginPath()
    ctx.arc(vp[0], vp[1], wallR(st, z), a, a + tn.arcL[i])
    ctx.stroke()
  }
  ctx.strokeStyle = PALE
  ctx.lineWidth = Math.max(0.7, st.unit * 1.1)
  ctx.globalAlpha = 0.3
  for (let j = 0; j < LONGS; j++) {
    ctx.beginPath()
    for (let k = 0; k <= 36; k++) {
      const z = 0.3 * (DEPTH / 0.3) ** (k / 36)
      const a = (j / LONGS) * Math.PI * 2 + twist(z, spin)
      const rad = wallR(st, z)
      if (k === 0) ctx.moveTo(vp[0] + Math.cos(a) * rad, vp[1] + Math.sin(a) * rad)
      else ctx.lineTo(vp[0] + Math.cos(a) * rad, vp[1] + Math.sin(a) * rad)
    }
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}

/** As estrelas viram riscos compridos e quentes voando pela parede. */
function drawStars(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  m: Motes,
  move: number,
  spin: number
): void {
  for (let i = 0; i < m.n; i++) {
    depth(m.tz[i], move * (1.3 + m.tz[i] * 0.6), dz)
    const z = dz[0]
    const z2 = z * 1.9
    const a = m.ta[i] + twist(z, spin)
    const a2 = m.ta[i] + twist(z2, spin)
    const k = 0.5 + m.tz[i] * 0.45
    ctx.globalAlpha = dz[1]
    ctx.strokeStyle = i % 3 === 0 ? HOT : i % 3 === 1 ? '#ffffff' : ORANGE
    ctx.lineWidth = m.size[i] * Math.min(3, 1.5 / Math.sqrt(z))
    ctx.beginPath()
    ctx.moveTo(vp[0] + Math.cos(a) * wallR(st, z) * k, vp[1] + Math.sin(a) * wallR(st, z) * k)
    ctx.lineTo(vp[0] + Math.cos(a2) * wallR(st, z2) * k, vp[1] + Math.sin(a2) * wallR(st, z2) * k)
    ctx.stroke()
  }
}

export function drawTunnel(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  art: VoidArt,
  tn: Tunnel,
  m: Motes,
  t: number
): void {
  if (t < TUNNEL_FROM || t >= WHITE_HOLE_MS) return
  const travel = tunnelAt(t)
  const lt = t - TUNNEL_FROM
  const move = lt * 0.0007 + travel ** 2.5 * 1.2
  const spin = lt * 0.0012
  vanish(st, t, vp)
  ctx.save()
  ctx.translate(vp[0], vp[1])
  ctx.fillStyle = tn.back
  ctx.fillRect(-st.w * 2, -st.h * 2, st.w * 4, st.h * 4)
  ctx.restore()
  drawClouds(ctx, st, art, tn, move, spin)
  drawMesh(ctx, st, tn, move, spin)
  drawWallStreaks(ctx, st, tn, vp[0], vp[1], move, spin, 1)
  ctx.globalCompositeOperation = 'lighter'
  drawStars(ctx, st, m, move, spin)
  // A saída: luz no fundo que cresce até tomar a tela.
  const exit = travel ** 4
  bloom(ctx, art.white, vp[0], vp[1], st.reach * (0.08 + 2.6 * exit), 0.75 + 0.25 * exit)
  bloom(ctx, art.white, st.cx, st.ny, st.reach * 0.6, pointBurstAt(t))
  const inv = invertAt(t)
  if (inv > 0.002) {
    // Diferença com laranja: o índigo vira brasa e a luz vira azul fundo.
    ctx.globalCompositeOperation = 'difference'
    ctx.globalAlpha = inv
    ctx.fillStyle = '#ff8c3c'
    ctx.fillRect(0, 0, st.w, st.h)
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
