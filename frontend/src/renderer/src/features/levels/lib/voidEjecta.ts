import { drawGlow, prog } from './sceneKit'
import { makeSprite, type Sprite } from './sceneSprite'
import { EMBER, HOT, ORANGE } from './voidArt'
import type { Bodies } from './voidPlanet'
import { BEAM_ROT } from './voidQuasar'
import type { VoidStage } from './voidStage'
import { ejectAt, QUASAR_MS, WHITE_HOLE_MS } from './voidTimeline'

/**
 * O que os impactos do marco 80 jogam para fora: pedaços do planeta
 * engolido, cuspidos pelo buraco branco girando na direção da câmera, e as
 * fagulhas do quasar (metade corre ao longo do feixe, metade se espalha).
 */

const SPARK_COLORS = [HOT, '#ffffff', ORANGE, EMBER] as const
const SHAPES = 5

/** Lascas do planeta: um pedaço da peça recortado num polígono torto, com a borda em brasa. */
function makeShards(bodies: Bodies, r: () => number): Sprite[] {
  const src = bodies.planet.art.body
  const R = bodies.planet.art.r
  const out: Sprite[] = []
  for (let k = 0; k < SHAPES; k++) {
    const size = R * (0.32 + r() * 0.2)
    const ox = (r() - 0.5) * R * 0.9
    const oy = (r() - 0.5) * R * 0.9
    const pts: number[] = []
    const n = 6 + Math.floor(r() * 3)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r() * 0.4
      const d = (size / 2) * (0.45 + r() * 0.55)
      pts.push(Math.cos(a) * d, Math.sin(a) * d)
    }
    out.push(
      makeSprite(-size / 2, -size / 2, size, size, 1, (g) => {
        g.beginPath()
        for (let i = 0; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1])
        g.closePath()
        g.save()
        g.clip()
        // Rocha escura com um pouco do mar e das nuvens, queimando do lado de baixo.
        g.fillStyle = '#15122a'
        g.fillRect(-size, -size, size * 2, size * 2)
        g.globalAlpha = 0.45
        if (src.canvas) g.drawImage(src.canvas, src.x - ox, src.y - oy, src.w, src.h)
        g.globalAlpha = 1
        const burn = g.createLinearGradient(0, -size / 2, 0, size / 2)
        burn.addColorStop(0, 'rgba(255,154,60,0)')
        burn.addColorStop(0.7, 'rgba(255,154,60,.25)')
        burn.addColorStop(1, 'rgba(255,244,220,.9)')
        g.fillStyle = burn
        g.fillRect(-size, -size, size * 2, size * 2)
        g.restore()
        g.strokeStyle = 'rgba(255,196,120,.8)'
        g.lineWidth = Math.max(1, size * 0.025)
        g.stroke()
      })
    )
  }
  return out
}

export interface Ejecta {
  /** Lascas pré-desenhadas; por pedaço: ângulo, alcance e giro. */
  shards: Sprite[]
  ang: Float32Array
  dist: Float32Array
  spin: Float32Array
  /** Fagulhas: direção, velocidade. */
  sdx: Float32Array
  sdy: Float32Array
  sv: Float32Array
}

export function makeEjecta(
  st: VoidStage,
  bodies: Bodies,
  debris: number,
  sparks: number,
  r: () => number
): Ejecta {
  const shards = makeShards(bodies, r)
  const ang = new Float32Array(debris)
  const dist = new Float32Array(debris)
  const spin = new Float32Array(debris)
  for (let i = 0; i < debris; i++) {
    ang[i] = ((i + r() * 0.8) / Math.max(1, debris)) * Math.PI * 2
    dist[i] = st.reach * (0.45 + r() * 0.55)
    spin[i] = (r() - 0.5) * 0.012
  }
  const sdx = new Float32Array(sparks)
  const sdy = new Float32Array(sparks)
  const sv = new Float32Array(sparks)
  for (let i = 0; i < sparks; i++) {
    const along = i % 2 === 0
    const a = along
      ? BEAM_ROT - Math.PI / 2 + (r() - 0.5) * 0.22 + (r() < 0.5 ? Math.PI : 0)
      : r() * Math.PI * 2
    sdx[i] = Math.cos(a)
    sdy[i] = Math.sin(a) * (along ? 1 : 0.55)
    sv[i] = st.reach * (along ? 0.6 + r() * 0.6 : 0.2 + r() * 0.45)
  }
  return { shards, ang, dist, spin, sdx, sdy, sv }
}

export function drawDebris(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  e: Ejecta,
  t: number,
  alpha: number
): void {
  const lt = t - WHITE_HOLE_MS
  const a = alpha * (1 - prog(lt, 380, 800))
  if (lt < 0 || a <= 0.002) return
  for (let i = 0; i < e.ang.length; i++) {
    const sp = e.shards[i % SHAPES]
    // Três cópias pelo caminho (rastro de movimento), a da frente inteira.
    for (let k = 2; k >= 0; k--) {
      const out = ejectAt(t - k * 22)
      const d = e.dist[i] * out
      const x = st.cx + Math.cos(e.ang[i]) * d
      const y = st.ny + Math.sin(e.ang[i]) * d * 0.8
      const size = (0.6 + 1.5 * out) * (0.6 + (i % 3) * 0.25)
      if (k === 0) {
        ctx.globalCompositeOperation = 'lighter'
        drawGlow(ctx, ORANGE, x, y, sp.w * size * 0.8, a * 0.55)
      }
      ctx.globalCompositeOperation = k === 0 ? 'source-over' : 'lighter'
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(e.spin[i] * (lt - k * 22))
      ctx.scale(size, size)
      ctx.globalAlpha = a * (k === 0 ? 1 : 0.3 / k)
      if (sp.canvas) ctx.drawImage(sp.canvas, sp.x, sp.y, sp.w, sp.h)
      ctx.restore()
    }
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}

export function drawSparks(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  e: Ejecta,
  t: number,
  alpha: number
): void {
  const lt = t - QUASAR_MS
  const a = alpha * (1 - prog(lt, 300, 950))
  if (lt < 0 || a <= 0.002) return
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'
  const go = 1 - Math.exp(-lt / 260)
  const back = 1 - Math.exp(-Math.max(0, lt - 60) / 260)
  for (let i = 0; i < e.sv.length; i++) {
    const d1 = e.sv[i] * go
    const d0 = e.sv[i] * back
    ctx.globalAlpha = a
    ctx.strokeStyle = SPARK_COLORS[i % SPARK_COLORS.length]
    ctx.lineWidth = (1.2 + (i % 3)) * st.unit
    ctx.beginPath()
    ctx.moveTo(st.cx + e.sdx[i] * d0, st.ny + e.sdy[i] * d0)
    ctx.lineTo(st.cx + e.sdx[i] * d1, st.ny + e.sdy[i] * d1)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
