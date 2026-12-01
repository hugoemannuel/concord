import { drawSoft } from './emberGlow'
import { stamp, type Sprite } from './sceneSprite'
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
const TRAIL = 20
const TRAIL_STEP = 7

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

/** Posição de uma bomba `u` ms depois do lançamento (num objeto reaproveitado). */
const at = { x: 0, y: 0 }
function bombAt(st: EmberStage, b: Bombs, i: number, u: number): void {
  const vx = b.vx[i] * st.w * 0.00045
  const vy = b.vy[i] * st.h * 0.0021
  at.x = st.cx + vx * u * (1 + u * 0.0006)
  at.y = st.craterY - vy * u + st.h * 0.0000034 * u * u
}

/** Uma passada das bombas: a fumaça do rastro (atrás) ou o fogo da cabeça. */
function bombPass(ctx: CanvasRenderingContext2D, st: EmberStage, b: Bombs, sp: Sprite, from: number, to: number, smoke: boolean, t: number, k: number): void {
  for (let i = 0; i < b.at.length; i++) {
    const lt = t - b.at[i]
    if (lt < 0 || lt > b.life[i]) continue
    const fade = (1 - (lt / b.life[i]) ** 3) * k
    const s = b.size[i] * st.unit * (1 + lt * 0.0012) * 0.22
    for (let j = from; j < to; j++) {
      bombAt(st, b, i, Math.max(0, lt - j * TRAIL_STEP))
      const taper = 1 - j / TRAIL
      stamp(ctx, sp, at.x, at.y, i + j + t * 0.004, s * (smoke ? 1.6 - taper : 0.4 + taper), fade * taper)
    }
  }
}

/** Bombas de lava em arco: cabeça de fogo, rastro grosso de chama e fumaça atrás. */
export function drawBombs(ctx: CanvasRenderingContext2D, st: EmberStage, b: Bombs, art: FlameArt, t: number, k: number): void {
  if (b.at.length === 0 || t < ERUPT_AT) return
  bombPass(ctx, st, b, art.smoke, 6, TRAIL, true, t, k)
  ctx.globalCompositeOperation = 'lighter'
  bombPass(ctx, st, b, art.warm, 2, 11, false, t, k)
  bombPass(ctx, st, b, art.hot, 0, 2, false, t, k)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}
