import type { GeodeStage } from './geodeStage'
import { FALL_DEPTH, FALL_FROM, GEODE_IMPACT_MS, LAND_AT } from './geodeTimeline'
import { drawGlow } from './sceneKit'
import { makeSprite, stamp, type Sprite } from './sceneSprite'

/**
 * A lanterna de mão que cai junto com a câmera no marco 50 e dá a escala do
 * geodo: gira devagar e o cone de luz branca-gelo varre as paredes de
 * cristal. Cai em velocidade constante (a câmera acelera, passa por ela e
 * freia), bate no chão e fica acesa lá embaixo, o cone pegando na erupção.
 */

export interface Lantern {
  body: Sprite
  cone: Sprite
  x: number
}

function paintBody(g: CanvasRenderingContext2D, s: number): void {
  // Corpo (cilindro ao longo de +x), cabeça mais larga e a lente acesa na ponta.
  const body = g.createLinearGradient(0, -s * 0.1, 0, s * 0.1)
  body.addColorStop(0, '#9ca3af')
  body.addColorStop(0.35, '#4b5563')
  body.addColorStop(1, '#111827')
  g.fillStyle = body
  g.fillRect(-s * 0.5, -s * 0.09, s * 0.66, s * 0.18)
  g.fillStyle = '#1f2937'
  for (let i = 0; i < 4; i++) g.fillRect(-s * (0.42 - i * 0.12), -s * 0.09, s * 0.03, s * 0.18)
  const head = g.createLinearGradient(0, -s * 0.16, 0, s * 0.16)
  head.addColorStop(0, '#d1d5db')
  head.addColorStop(0.4, '#6b7280')
  head.addColorStop(1, '#111827')
  g.fillStyle = head
  g.beginPath()
  g.moveTo(s * 0.16, -s * 0.09)
  g.lineTo(s * 0.4, -s * 0.16)
  g.lineTo(s * 0.4, s * 0.16)
  g.lineTo(s * 0.16, s * 0.09)
  g.closePath()
  g.fill()
  g.fillStyle = '#f0f9ff'
  g.fillRect(s * 0.4, -s * 0.15, s * 0.05, s * 0.3)
}

/** Cone de luz a partir da lente (apontando para +x), mais forte no eixo. */
function paintCone(g: CanvasRenderingContext2D, L: number): void {
  const half = 0.32
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, L)
  grad.addColorStop(0, 'rgba(240,249,255,.55)')
  grad.addColorStop(0.25, 'rgba(224,231,255,.28)')
  grad.addColorStop(0.7, 'rgba(196,181,253,.1)')
  grad.addColorStop(1, 'rgba(196,181,253,0)')
  g.fillStyle = grad
  g.beginPath()
  g.moveTo(0, 0)
  g.arc(0, 0, L, -half, half)
  g.closePath()
  g.fill()
}

export function makeLantern(st: GeodeStage): Lantern {
  const s = 80 * st.unit
  const L = Math.max(st.w, st.h) * 0.75
  return {
    body: makeSprite(-s * 0.52, -s * 0.18, s * 1, s * 0.36, 2, (g) => paintBody(g, s)),
    cone: makeSprite(0, -L * 0.33, L, L * 0.66, 0.4, (g) => paintCone(g, L)),
    x: st.cx + st.w * 0.14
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
  const ground = st.floor + st.h * 0.03
  // Cai quase junto com a câmera (fica na tela), sobe um pouco quando ela acelera
  // e, depois do pouso, continua caindo até o chão.
  const y = Math.min(ground, Math.max(st.h * 0.14, st.h * 0.42 + (lanternDepth(t) - camDepth) * st.h * 0.2))
  const landed = y >= ground
  const x = ln.x + Math.sin(t * 0.004) * 24 * st.unit
  // Gira devagar caindo (o cone varre as paredes); no chão fica apontando para o lado.
  const rot = landed ? -2.9 : t * 0.0042 + 0.6
  ctx.globalCompositeOperation = 'lighter'
  stamp(ctx, ln.cone, x, y, rot, 1, 0.9)
  drawGlow(ctx, '#e0f2fe', x + Math.cos(rot) * 34 * st.unit, y + Math.sin(rot) * 34 * st.unit, 60 * st.unit, 0.8)
  ctx.globalCompositeOperation = 'source-over'
  stamp(ctx, ln.body, x, y, rot, 1, 1)
}
