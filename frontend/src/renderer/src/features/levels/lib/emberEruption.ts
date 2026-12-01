import { drawGlow, hexA } from './sceneKit'
import { drawSoft } from './emberGlow'
import { makeSprite, stamp, type Sprite } from './sceneSprite'
import type { EmberStage } from './emberStage'
import { columnAt, ERUPT_AT, eruptAt, flashAt } from './emberTimeline'

/**
 * A erupção: a coluna de fogo saindo da cratera (bolas de fogo subindo em
 * laço, das amarelas às vermelhas), o cogumelo de cinzas abrindo em cima e as
 * bombas de lava em arco, cada uma com o rastro calculado na hora (sem
 * guardar posições).
 */

const COLUMN = 22
const PLUME = 16
const TRAIL = 8
const TRAIL_STEP = 26

export interface FlameArt {
  /** Bolas de fogo: do miolo branco ao vermelho escuro. */
  hot: Sprite
  warm: Sprite
  red: Sprite
  smoke: Sprite
}

export interface Bombs {
  at: Float32Array
  vx: Float32Array
  vy: Float32Array
  life: Float32Array
  size: Float32Array
}

function paintPuff(g: CanvasRenderingContext2D, r: () => number, stops: [number, string, number][]): void {
  for (let i = 0; i < 5; i++) {
    const x = (r() - 0.5) * 30
    const y = (r() - 0.5) * 30
    const rad = 34 + r() * 30
    const grad = g.createRadialGradient(x, y, 0, x, y, rad)
    for (const [at, color, a] of stops) grad.addColorStop(at, hexA(color, a))
    g.fillStyle = grad
    g.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
}

export function makeFlameArt(r: () => number): FlameArt {
  const puff = (stops: [number, string, number][]): Sprite =>
    makeSprite(-64, -64, 128, 128, 1, (g) => paintPuff(g, r, stops))
  return {
    hot: puff([
      [0, '#ffffff', 0.9],
      [0.25, '#fde68a', 0.7],
      [0.6, '#f97316', 0.3],
      [1, '#b91c1c', 0]
    ]),
    warm: puff([
      [0, '#fde68a', 0.7],
      [0.35, '#f97316', 0.5],
      [0.75, '#dc2626', 0.18],
      [1, '#7f1d1d', 0]
    ]),
    red: puff([
      [0, '#f87171', 0.45],
      [0.5, '#b91c1c', 0.3],
      [1, '#450a0a', 0]
    ]),
    smoke: makeSprite(-64, -64, 128, 128, 1, (g) => paintBillow(g, r))
  }
}

/** Rolo de cinza escuro com a barriga acesa pela lava (só onde há fumaça). */
function paintBillow(g: CanvasRenderingContext2D, r: () => number): void {
  paintPuff(g, r, [
    [0, '#1f1418', 0.95],
    [0.55, '#170e12', 0.75],
    [1, '#0c0709', 0]
  ])
  g.globalCompositeOperation = 'source-atop'
  const grad = g.createRadialGradient(0, 60, 0, 0, 60, 46)
  grad.addColorStop(0, 'rgba(234,88,12,.5)')
  grad.addColorStop(0.5, 'rgba(154,52,18,.22)')
  grad.addColorStop(1, 'rgba(127,29,29,0)')
  g.fillStyle = grad
  g.fillRect(-64, -64, 128, 128)
  g.globalCompositeOperation = 'source-over'
}

export function makeBombs(n: number, r: () => number): Bombs {
  const b: Bombs = {
    at: new Float32Array(n),
    vx: new Float32Array(n),
    vy: new Float32Array(n),
    life: new Float32Array(n),
    size: new Float32Array(n)
  }
  for (let i = 0; i < n; i++) {
    b.at[i] = ERUPT_AT + 20 + (i / Math.max(1, n)) * 900 + r() * 80
    b.vx[i] = (r() - 0.5) * 2
    b.vy[i] = 0.7 + r() * 0.5
    b.life[i] = 900 + r() * 500
    b.size[i] = 0.6 + r() * 0.9
  }
  return b
}

/** Cogumelo de cinzas: o tronco sobe com a coluna e o chapéu abre em cima (por baixo do fogo). */
export function drawPlume(ctx: CanvasRenderingContext2D, st: EmberStage, art: FlameArt, t: number, k: number): void {
  const e = eruptAt(t)
  if (e <= 0) return
  const grow = Math.min(1, (t - ERUPT_AT) / 1400)
  const top = st.craterY * (1 - 0.82 * e)
  const unit = Math.max(st.w, st.h * 0.7) / 128
  for (let i = 0; i < PLUME; i++) {
    const stem = i < 6
    const f = stem ? i / 6 : (i - 6) / (PLUME - 6)
    const a = f * Math.PI * 2 + i
    const spread = st.w * (0.06 + 0.3 * grow) * (0.5 + 0.5 * Math.sin(i * 1.7) ** 2)
    const x = stem ? st.cx + Math.sin(i * 2.1 + t * 0.002) * st.w * 0.03 : st.cx + Math.cos(a) * spread
    const y = stem ? st.craterY - (st.craterY - top) * f : top + Math.sin(a) * spread * 0.25
    const s = unit * (stem ? 0.12 + 0.16 * f : 0.2 + 0.22 * grow) * (0.8 + 0.4 * Math.sin(i * 2.3))
    stamp(ctx, art.smoke, x + (t - ERUPT_AT) * 0.008 * st.unit, y, i + t * 0.0003, s, 0.95 * k)
  }
}

/** Coluna de fogo: bolas subindo em laço; as de baixo brancas, as de cima vermelhas. */
export function drawColumn(ctx: CanvasRenderingContext2D, st: EmberStage, art: FlameArt, t: number, k: number): void {
  const c = columnAt(t) * k
  if (c <= 0.01) return
  const height = st.craterY * 1.05 * eruptAt(t)
  ctx.globalCompositeOperation = 'lighter'
  const blast = flashAt(t, ERUPT_AT, 500)
  drawSoft(ctx, '#fef3c7', st.cx, st.craterY, st.volcanoHalf * (0.6 + 1.8 * blast), blast * k)
  for (let i = 0; i < COLUMN; i++) {
    const ph = (i / COLUMN + (t - ERUPT_AT) * 0.0011) % 1
    const y = st.craterY - ph * height
    const base = Math.max(st.w, st.h * 0.7) / 128
    const x = st.cx + Math.sin(i * 2.3 + t * 0.005) * base * 4 * (0.3 + ph)
    const s = base * (0.06 + 0.16 * ph) * (0.85 + 0.3 * Math.sin(i * 1.3))
    const sp = ph < 0.3 ? art.hot : ph < 0.65 ? art.warm : art.red
    stamp(ctx, sp, x, y, i * 0.7 + t * 0.002, s, c * (1 - ph * ph))
  }
  ctx.globalCompositeOperation = 'source-over'
}

/** Bombas de lava em arco, com rastro, e o clarão onde caem. */
export function drawBombs(ctx: CanvasRenderingContext2D, st: EmberStage, b: Bombs, t: number, k: number): void {
  const n = b.at.length
  if (n === 0 || t < ERUPT_AT) return
  const g = st.h * 0.0000034
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'butt'
  for (let i = 0; i < n; i++) {
    const lt = t - b.at[i]
    if (lt < 0 || lt > b.life[i]) continue
    const vx = b.vx[i] * st.w * 0.00045
    const vy = b.vy[i] * st.h * 0.0021
    const fade = 1 - (lt / b.life[i]) ** 3
    const s = b.size[i] * st.unit * (1 + lt * 0.0012)
    let px = 0
    let py = 0
    for (let j = 0; j < TRAIL; j++) {
      const u = Math.max(0, lt - j * TRAIL_STEP)
      const x = st.cx + vx * u * (1 + u * 0.0006)
      const y = st.craterY - vy * u + g * u * u
      if (j > 0) {
        const taper = 1 - j / TRAIL
        ctx.beginPath()
        ctx.moveTo(px, py)
        ctx.lineTo(x, y)
        ctx.strokeStyle = j < 3 ? '#fde68a' : j < 5 ? '#f97316' : '#7f1d1d'
        ctx.globalAlpha = fade * k * taper
        ctx.lineWidth = 6 * s * taper + 0.5
        ctx.stroke()
      }
      px = x
      py = y
    }
    const hx = st.cx + vx * lt * (1 + lt * 0.0006)
    const hy = st.craterY - vy * lt + g * lt * lt
    drawGlow(ctx, '#fbbf24', hx, hy, 9 * s, fade * k)
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}
