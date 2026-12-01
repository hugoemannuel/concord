import type { GeodeStage } from './geodeStage'
import { FALL_DEPTH, FALL_FROM, GEODE_IMPACT_MS, LAND_AT } from './geodeTimeline'
import { drawGlow } from './sceneKit'
import { makeSprite, stamp, type Sprite } from './sceneSprite'

/**
 * A lanterna que cai junto com a câmera no marco 50: pequena, girando, com a
 * luz branca-rosada; é ela que dá a escala do geodo. Cai em velocidade
 * constante (a câmera acelera, passa por ela e freia), bate no chão e fica
 * acesa lá embaixo durante a erupção.
 */

export interface Lantern {
  sprite: Sprite
  x: number
}

function paintLantern(g: CanvasRenderingContext2D, s: number): void {
  g.lineJoin = 'round'
  g.strokeStyle = '#3f3a4a'
  g.lineWidth = s * 0.08
  // Alça.
  g.beginPath()
  g.arc(0, -s * 0.62, s * 0.22, Math.PI, 0)
  g.stroke()
  // Tampa e base.
  g.fillStyle = '#2a2433'
  g.fillRect(-s * 0.32, -s * 0.62, s * 0.64, s * 0.14)
  g.fillRect(-s * 0.36, s * 0.42, s * 0.72, s * 0.14)
  // Vidro aceso e as hastes.
  g.fillStyle = '#fdf4ff'
  g.fillRect(-s * 0.24, -s * 0.48, s * 0.48, s * 0.9)
  g.fillStyle = '#f9a8d4'
  g.fillRect(-s * 0.12, -s * 0.2, s * 0.24, s * 0.4)
  g.fillStyle = '#2a2433'
  for (let i = 0; i < 3; i++) g.fillRect((-0.28 + i * 0.24) * s, -s * 0.48, s * 0.08, s * 0.9)
}

export function makeLantern(st: GeodeStage): Lantern {
  const s = 26 * st.unit
  return {
    sprite: makeSprite(-s * 0.5, -s * 0.9, s, s * 1.5, 2, (g) => paintLantern(g, s)),
    x: st.cx + st.w * 0.16
  }
}

/** Profundidade da lanterna (alturas de tela): cai sempre na mesma velocidade. */
const lanternDepth = (t: number): number =>
  (FALL_DEPTH * (t - (FALL_FROM - 120))) / (LAND_AT - (FALL_FROM - 120))

export function drawLantern(
  ctx: CanvasRenderingContext2D,
  st: GeodeStage,
  ln: Lantern,
  t: number,
  camDepth: number
): void {
  if (t < FALL_FROM || t > GEODE_IMPACT_MS) return
  const ground = st.floor + st.h * 0.02
  const y = Math.min(ground, st.h * 0.42 + (lanternDepth(t) - camDepth) * st.h * 0.85)
  const landed = y >= ground
  const x = ln.x + Math.sin(t * 0.004) * 24 * st.unit
  const rot = landed ? 1.35 : t * 0.006
  ctx.globalCompositeOperation = 'lighter'
  drawGlow(ctx, '#f9a8d4', x, y, 120 * st.unit, 0.55)
  drawGlow(ctx, '#fdf4ff', x, y, 40 * st.unit, 0.8)
  ctx.globalCompositeOperation = 'source-over'
  stamp(ctx, ln.sprite, x, y, rot, 1, 1)
}
