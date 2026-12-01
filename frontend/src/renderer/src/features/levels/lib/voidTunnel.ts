import { bloom, HOT, ORANGE, PALE, type VoidArt } from './voidArt'
import type { Motes } from './voidMotes'
import type { VoidStage } from './voidStage'
import {
  invertAt,
  invertRadiusAt,
  pointBurstAt,
  TUNNEL_FROM,
  tunnelAt,
  WHITE_HOLE_MS
} from './voidTimeline'
import { DEPTH, depth, twist, wallR } from './voidTube'
import { RINGS, WALL_COLORS, WALLS, type Tunnel } from './voidTunnelArt'
import { drawFog, drawPanels, drawRibs } from './voidTunnelParts'

/**
 * O buraco de minhoca do marco 80: paredes de nuvens de luz dobrada em
 * camadas, costelas de luz e placas da malha passando em alta velocidade,
 * arcos partidos e linhas em espiral (a malha virada tubo), estrelas
 * esticadas em riscos de espessuras bem diferentes, neblina de profundidade
 * e um miolo de luz que pulsa e anda (o túnel faz curva). Os pulsos de cor
 * invertida saem do miolo como uma onda. Os riscos da parede também servem
 * para a queda e para a explosão do buraco branco.
 */

export type { Tunnel } from './voidTunnelArt'
export { makeTunnel } from './voidTunnelArt'

const LONGS = 10
const dz = new Float32Array(2)
const vp = new Float32Array(2)

/** Ponto de fuga: faz curvas (duas ondas somadas), cada vez mais fechadas. */
function vanish(st: VoidStage, t: number, out: Float32Array): void {
  const lt = t - TUNNEL_FROM
  out[0] = st.cx + (Math.sin(lt * 0.0024) * 0.11 + Math.sin(lt * 0.0057 + 2) * 0.04) * st.w
  out[1] = st.ny + (Math.sin(lt * 0.0019 + 1) * 0.08 + Math.sin(lt * 0.0049) * 0.03) * st.h
}

/** Riscos de luz correndo pela parede de um tubo centrado em (x, y). */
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
    const rm = wallR(st, zm) * k * 1.02
    const r2 = wallR(st, z2) * k
    ctx.beginPath()
    ctx.moveTo(x + Math.cos(a1) * r1, y + Math.sin(a1) * r1)
    ctx.quadraticCurveTo(
      x + Math.cos(am) * rm,
      y + Math.sin(am) * rm,
      x + Math.cos(a2) * r2,
      y + Math.sin(a2) * r2
    )
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** Tudo o que voa pelo tubo (também usado na explosão do buraco branco). */
export function drawTube(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  tn: Tunnel,
  x: number,
  y: number,
  move: number,
  spin: number,
  alpha: number
): void {
  drawFog(ctx, tn, x, y, move, spin, alpha)
  drawPanels(ctx, st, tn, x, y, move, spin, alpha)
  drawRibs(ctx, st, tn, x, y, move, spin, alpha)
  drawWallStreaks(ctx, st, tn, x, y, move, spin, alpha)
}

/** A malha virada tubo: arcos partidos vindo para a câmera e linhas em espiral. */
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
  ctx.globalAlpha = 0.28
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

/** As estrelas viram riscos longos e curvos, finos e grossos, com brilho nos grossos. */
function drawStars(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  m: Motes,
  move: number,
  spin: number
): void {
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  for (let i = 0; i < m.n; i++) {
    depth(m.tz[i], move * (1.3 + m.tz[i] * 0.6), dz)
    const z = dz[0]
    const z2 = z * 2.6
    const zm = z * 1.6
    const k = 0.5 + m.tz[i] * 0.45
    const thick = m.size[i] * (1 + (i % 4) * 1.3) * Math.min(3, 1.5 / Math.sqrt(z))
    const a = m.ta[i] + twist(z, spin)
    const am = m.ta[i] + twist(zm, spin)
    const a2 = m.ta[i] + twist(z2, spin)
    for (let pass = i % 4 > 1 ? 0 : 1; pass < 2; pass++) {
      ctx.globalAlpha = dz[1] * (pass ? 1 : 0.2)
      ctx.strokeStyle = pass ? (i % 3 === 0 ? HOT : i % 3 === 1 ? '#ffffff' : ORANGE) : PALE
      ctx.lineWidth = pass ? thick : thick * 4
      ctx.beginPath()
      ctx.moveTo(vp[0] + Math.cos(a) * wallR(st, z) * k, vp[1] + Math.sin(a) * wallR(st, z) * k)
      ctx.quadraticCurveTo(
        vp[0] + Math.cos(am) * wallR(st, zm) * k,
        vp[1] + Math.sin(am) * wallR(st, zm) * k,
        vp[0] + Math.cos(a2) * wallR(st, z2) * k,
        vp[1] + Math.sin(a2) * wallR(st, z2) * k
      )
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
}

/** O miolo que pulsa, a neblina de profundidade em volta dele e a saída crescendo. */
function drawCore(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  art: VoidArt,
  t: number,
  travel: number
): void {
  ctx.globalCompositeOperation = 'lighter'
  const lt = t - TUNNEL_FROM
  const pulse = 0.5 + 0.5 * Math.sin(lt * 0.021)
  bloom(ctx, art.indigo, vp[0], vp[1], st.reach * 0.7, 0.45)
  bloom(ctx, art.pale, vp[0], vp[1], st.reach * (0.22 + 0.06 * pulse), 0.55 + 0.25 * pulse)
  bloom(ctx, art.hot, vp[0], vp[1], st.reach * (0.08 + 0.04 * pulse), 0.5 * pulse)
  const exit = travel ** 4
  bloom(ctx, art.white, vp[0], vp[1], st.reach * (0.07 + 2.6 * exit), 0.8 + 0.2 * exit)
  bloom(ctx, art.white, st.cx, st.ny, st.reach * 0.6, pointBurstAt(t))
}

/** Pulso de cor invertida: um disco que sai do miolo e inverte por onde passa. */
function drawInvert(ctx: CanvasRenderingContext2D, st: VoidStage, tn: Tunnel, t: number): void {
  const a = invertAt(t)
  if (a <= 0.002) return
  ctx.save()
  ctx.translate(vp[0], vp[1])
  const rad = Math.max(1, st.reach * 2.4 * invertRadiusAt(t))
  ctx.scale(rad, rad)
  ctx.globalCompositeOperation = 'difference'
  ctx.globalAlpha = a
  ctx.fillStyle = tn.invert
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()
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
  drawTube(ctx, st, tn, vp[0], vp[1], move, spin, 1)
  drawMesh(ctx, st, tn, move, spin)
  drawStars(ctx, st, m, move, spin)
  drawCore(ctx, st, art, t, travel)
  drawInvert(ctx, st, tn, t)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
