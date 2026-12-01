import { drawGlow } from './sceneKit'
import { stamp } from './sceneSprite'
import { bloom, HOT, PALE, type VoidArt } from './voidArt'
import { drawHelix, type Helix } from './voidPlasma'
import type { VoidStage } from './voidStage'

/**
 * O buraco negro do marco 80 no centro (cx, ny): a metade de trás do disco,
 * o halo (a luz de trás dobrada por cima e por baixo da sombra), a sombra, o
 * anel de fótons, a metade da frente do disco, o lado que vem na nossa
 * direção mais forte (Doppler) e os jatos.
 */

/** Achatamento do disco (inclinado quase de lado) e a inclinação dele. */
export const TILT = 0.22
export const LEAN = -0.13

export interface HoleLook {
  /** Escala da sombra (1 = formado). */
  size: number
  /** Giro do disco (rad). */
  spin: number
  /** Força do disco, do halo e do anel (0–1). */
  disk: number
  ring: number
  jets: number
  /** Comprimento dos jatos (0–1). */
  jetLen: number
}

function diskHalf(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  art: VoidArt,
  h: HoleLook,
  front: boolean
): void {
  const big = st.rs * 4 * h.size
  ctx.save()
  ctx.translate(st.cx, st.ny)
  ctx.rotate(LEAN)
  ctx.beginPath()
  ctx.rect(-big, front ? 0 : -big, big * 2, big)
  ctx.clip()
  ctx.scale(1, TILT)
  ctx.rotate(h.spin)
  ctx.scale(h.size, h.size)
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = h.disk
  if (art.disk.canvas)
    ctx.drawImage(art.disk.canvas, art.disk.x, art.disk.y, art.disk.w, art.disk.h)
  else art.disk.paint(ctx)
  ctx.restore()
}

const JET_STRANDS = [PALE, '#ffffff', '#818cf8'] as const
const jetHelix: Helix = { len: 0, width: 0, turns: 6, phase: 0, lineWidth: 1 }

/** Jatos: colunas de plasma com fios em hélice e nós de luz correndo para fora. */
function drawJets(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  art: VoidArt,
  h: HoleLook,
  t: number
): void {
  if (h.jets <= 0.002) return
  ctx.globalCompositeOperation = 'lighter'
  const flicker = 0.85 + 0.15 * Math.sin(t * 0.043)
  const len = Math.max(0.05, h.jetLen) * h.size ** 0.5
  jetHelix.len = art.jet.h * len * 0.85
  jetHelix.width = st.rs * 0.2 * h.size
  jetHelix.phase = t * 0.03
  jetHelix.lineWidth = Math.max(0.8, st.unit * 1.2)
  for (const dir of [0, Math.PI]) {
    stamp(ctx, art.jet, st.cx, st.ny, LEAN + dir, len, h.jets * flicker * 0.55, 1)
    ctx.save()
    ctx.translate(st.cx, st.ny)
    ctx.rotate(LEAN + dir)
    drawHelix(ctx, jetHelix, JET_STRANDS, h.jets * 0.45)
    for (let k = 0; k < 4; k++) {
      const u = ((t * 0.0011 + k / 4 + dir) % 1) ** 1.2
      bloom(
        ctx,
        k % 2 ? art.pale : art.white,
        0,
        -u * jetHelix.len,
        st.rs * (0.25 + 0.5 * u),
        h.jets * (1 - u)
      )
    }
    ctx.restore()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

/** A sombra com o anel de fótons e o halo de trás. */
function drawShadow(ctx: CanvasRenderingContext2D, st: VoidStage, art: VoidArt, h: HoleLook): void {
  const rs = st.rs * h.size
  ctx.globalCompositeOperation = 'lighter'
  stamp(ctx, art.halo, st.cx, st.ny, -h.spin * 0.5, h.size, h.disk * 0.95, 1)
  // A luz do lado de trás do disco subindo por cima da sombra (o arco de cima é mais grosso).
  stamp(ctx, art.halo, st.cx, st.ny - rs * 0.16, h.spin * 0.3, h.size * 1.1, h.disk * 0.6, 0.92)
  bloom(ctx, art.hot, st.cx, st.ny, rs * 3, 0.35 * h.disk)
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = '#000000'
  ctx.beginPath()
  ctx.arc(st.cx, st.ny, rs, 0, Math.PI * 2)
  ctx.fill()
  if (h.ring > 0.002) {
    ctx.globalCompositeOperation = 'lighter'
    stamp(
      ctx,
      art.ring,
      st.cx,
      st.ny,
      h.spin * 0.08,
      h.size * (0.9 + 0.1 * h.ring),
      h.ring * 0.85,
      1
    )
    ctx.strokeStyle = HOT
    ctx.lineWidth = Math.max(1, rs * 0.045)
    ctx.globalAlpha = h.ring
    ctx.beginPath()
    ctx.arc(st.cx, st.ny, rs * 1.03, 0, Math.PI * 2)
    ctx.stroke()
    ctx.strokeStyle = PALE
    ctx.lineWidth = Math.max(0.6, rs * 0.018)
    ctx.globalAlpha = h.ring * 0.6
    ctx.beginPath()
    ctx.arc(st.cx, st.ny, rs * 1.12, -2.6, 0.9)
    ctx.stroke()
    ctx.globalAlpha = 1
    ctx.globalCompositeOperation = 'source-over'
  }
}

/** Atrás do buraco: a metade de trás do disco (o resto vem em `drawHoleFront`). */
export function drawHoleBack(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  art: VoidArt,
  h: HoleLook
): void {
  if (h.size <= 0.002) return
  if (h.disk > 0.002) diskHalf(ctx, st, art, h, false)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

export function drawHoleFront(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  art: VoidArt,
  h: HoleLook,
  t: number
): void {
  if (h.size <= 0.002) return
  drawShadow(ctx, st, art, h)
  if (h.disk > 0.002) {
    diskHalf(ctx, st, art, h, true)
    // O lado que gira na nossa direção brilha mais.
    ctx.globalCompositeOperation = 'lighter'
    const rs = st.rs * h.size
    drawGlow(ctx, HOT, st.cx - rs * 1.9, st.ny + rs * 0.3, rs * 1.3, 0.45 * h.disk)
  }
  drawJets(ctx, st, art, h, t)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
