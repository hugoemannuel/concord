import type { Sprite } from './sceneSprite'
import { ORANGE, PALE } from './voidArt'
import type { VoidStage } from './voidStage'
import { depth, twist, wallR } from './voidTube'
import { PANELS, RIBS, type Tunnel } from './voidTunnelArt'

/**
 * As estruturas do tubo do marco 80 vindo do fundo e estourando para fora da
 * tela: as paredes de nuvens em camadas (zoom sem fim), as costelas de luz e
 * as placas da malha deformada. Desenhadas em volta de (x, y).
 */

const dz = new Float32Array(2)

/** Uma pilha de zoom sem fim: três cópias da textura, cada uma o dobro da outra. */
function fogStack(
  ctx: CanvasRenderingContext2D,
  sp: Sprite,
  x: number,
  y: number,
  phase: number,
  turn: number,
  alpha: number
): void {
  if (!sp.canvas) return
  for (let k = 0; k < 3; k++) {
    const level = k + phase
    const scale = 0.4 * 2.3 ** level
    ctx.save()
    ctx.translate(x, y)
    // O giro acompanha o tamanho: a cópia que cresce encaixa na de cima, sem salto.
    ctx.rotate(turn + level * 0.9)
    ctx.scale(scale, scale)
    ctx.globalAlpha = alpha * Math.min(1, level, 3 - level)
    ctx.drawImage(sp.canvas, sp.x, sp.y, sp.w, sp.h)
    ctx.restore()
  }
}

export function drawFog(
  ctx: CanvasRenderingContext2D,
  tn: Tunnel,
  x: number,
  y: number,
  move: number,
  spin: number,
  alpha: number
): void {
  if (alpha <= 0.002) return
  ctx.globalCompositeOperation = 'lighter'
  const p = move * 1.6
  fogStack(ctx, tn.fogA, x, y, p - Math.floor(p), spin, alpha)
  if (alpha < 0.9) return
  const q = move * 1.2 + 0.5
  fogStack(ctx, tn.fogB, x, y, q - Math.floor(q), -spin * 1.3 + 2, alpha * 0.8)
  ctx.globalAlpha = 1
}

/** Costelas: arcos grossos de luz que passam pela câmera (brilho largo e miolo). */
export function drawRibs(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  tn: Tunnel,
  x: number,
  y: number,
  move: number,
  spin: number,
  alpha: number
): void {
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  for (let i = 0; i < RIBS; i++) {
    depth(i / RIBS + 0.05, move * 0.9, dz)
    const z = dz[0]
    const rad = wallR(st, z) * 0.92
    const a = tn.ribA[i] + twist(z, spin)
    const w = (st.rs * 0.35) / z
    for (const pass of [0, 1]) {
      ctx.globalAlpha = alpha * dz[1] * (pass ? 0.75 : 0.16)
      ctx.strokeStyle = pass ? (i % 3 === 0 ? '#fff4dc' : '#e0e7ff') : i % 2 ? ORANGE : PALE
      ctx.lineWidth = pass ? Math.max(1, w * 0.18) : w
      ctx.beginPath()
      ctx.arc(x, y, rad, a, a + tn.ribL[i])
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
}

/** Placas da malha: setores da parede, torcidos pela espiral, vindo para a câmera. */
export function drawPanels(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  tn: Tunnel,
  x: number,
  y: number,
  move: number,
  spin: number,
  alpha: number
): void {
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineJoin = 'round'
  const span = (Math.PI * 2) / 16
  for (let i = 0; i < PANELS; i++) {
    depth(tn.panZ[i], move * 1.1, dz)
    const z = dz[0]
    const z2 = z * 1.4
    const r1 = wallR(st, z)
    const r2 = wallR(st, z2)
    const a1 = tn.panA[i] + twist(z, spin)
    const a2 = tn.panA[i] + twist(z2, spin)
    ctx.beginPath()
    ctx.arc(x, y, r1, a1, a1 + span)
    ctx.arc(x, y, r2, a2 + span, a2, true)
    ctx.closePath()
    ctx.globalAlpha = alpha * dz[1] * 0.07
    ctx.fillStyle = i % 4 === 0 ? ORANGE : PALE
    ctx.fill()
    ctx.globalAlpha = alpha * dz[1] * 0.55
    ctx.strokeStyle = PALE
    ctx.lineWidth = Math.max(0.7, (1.6 * st.unit) / Math.sqrt(z))
    ctx.stroke()
  }
  ctx.globalAlpha = 1
}
