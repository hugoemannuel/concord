import { easeOut, prog } from './sceneKit'
import { drawSoft } from './emberGlow'
import { stamp, type Sprite } from './sceneSprite'
import { BIRD_SIZE, makeBird } from './emberPhoenixArt'
import type { EmberTex } from './emberTextures'
import type { DragonArt } from './emberDragonArt'
import type { EmberStage } from './emberStage'
import { COIL, coilAt, flashAt, NOVA_AT, phoenixAt } from './emberTimeline'

/**
 * Impacto 2: o dragão volta, se enrosca em volta do número apertando e
 * acendendo até ficar incandescente, e detona numa nova em forma de fênix de
 * asas abertas (penas de fogo somadas, pontas violeta), com a onda de fogo
 * em arcos incompletos.
 */

const COIL_PTS = 44
const ARCS: [number, number, number, number][] = [
  // início (rad), abertura, velocidade, deslocamento do centro (fração da fonte)
  [-2.7, 1.5, 1, 0],
  [-0.6, 1.2, 0.86, 0.08],
  [0.9, 1.7, 0.74, -0.06],
  [2.4, 1.0, 0.95, 0.04],
  [-1.6, 0.8, 0.62, -0.1]
]

/** Faixas de cada arco: largura, alfa. */
const ARC_BANDS = [70, 0.3, 42, 0.5, 18, 0.8]

export interface Phoenix {
  bird: Sprite
  /** Tamanho de referência do pássaro (unidades da peça). */
  size: number
  tex: EmberTex
}

export function makePhoenix(w: number, r: () => number, tex: EmberTex): Phoenix {
  return { bird: makeBird(w, r, tex), size: BIRD_SIZE, tex }
}

/** Raio e altura da espiral em volta do número; `front` = metade da frente. */
function coilPath(ctx: CanvasRenderingContext2D, st: EmberStage, c: number, j0: number, j1: number, out: { x: number; y: number }): void {
  const big = 1 + 3.2 * (1 - c) ** 2
  const head = -Math.PI / 2 + c * Math.PI * 2.6
  for (let j = j0; j <= j1; j++) {
    const th = head - j * 0.2
    const rx = st.fontPx * (1.05 + 0.25 * Math.sin(j * 0.3)) * big
    const ry = rx * 0.42
    const x = st.cx + Math.cos(th) * rx
    const y = st.ny + Math.sin(th) * ry - (j / COIL_PTS - 0.5) * st.fontPx * 0.5
    if (j === j0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
    if (j === 0) {
      out.x = x
      out.y = y
    }
  }
}

const headAt = { x: 0, y: 0 }

/**
 * O corpo enroscado: metade de trás antes do número, a da frente depois
 * (`front`). O corpo escurece em volta e acende por dentro quando aperta.
 */
export function drawCoil(ctx: CanvasRenderingContext2D, st: EmberStage, art: DragonArt, t: number, front: boolean): void {
  if (t < COIL[0] || t >= NOVA_AT) return
  const c = coilAt(t)
  const u = st.unit
  const head = -Math.PI / 2 + c * Math.PI * 2.6
  ctx.lineCap = 'butt'
  ctx.lineJoin = 'round'
  // Desenha em trechos de 4 vértebras: só os da frente (sen > 0) ou os de trás.
  for (let j = 0; j < COIL_PTS; j += 4) {
    const isFront = Math.sin(head - (j + 2) * 0.2) > 0
    if (isFront !== front) continue
    const taper = 1 - j / COIL_PTS
    ctx.beginPath()
    coilPath(ctx, st, c, j, Math.min(COIL_PTS, j + 4), headAt)
    ctx.globalAlpha = 1
    ctx.strokeStyle = art.rock ?? '#120405'
    ctx.lineWidth = (6 + 38 * taper) * u
    ctx.stroke()
    // Por dentro o corpo acende conforme aperta (brilho largo e fraco, miolo fino).
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = '#9a3412'
    ctx.globalAlpha = 0.2 + 0.5 * c
    ctx.lineWidth = (4 + 30 * taper) * u * c
    ctx.stroke()
    ctx.strokeStyle = c > 0.65 ? '#fde68a' : '#f97316'
    ctx.globalAlpha = 0.3 + 0.6 * c
    ctx.lineWidth = (1 + 3 * taper) * u
    ctx.stroke()
    ctx.globalCompositeOperation = 'source-over'
  }
  if (!front) return
  ctx.beginPath()
  coilPath(ctx, st, c, 0, 1, headAt)
  const ang = head + Math.PI / 2
  stamp(ctx, art.head, headAt.x, headAt.y, Math.atan2(Math.cos(ang) * 0.42, -Math.sin(ang)), u * 1.5, 1)
  ctx.globalCompositeOperation = 'lighter'
  drawSoft(ctx, '#fbbf24', st.cx, st.ny, st.fontPx * 2.2, 0.7 * prog(t, NOVA_AT - 300, NOVA_AT), 0.7)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** A nova: clarão, a fênix abrindo as asas e os arcos de fogo correndo para fora. */
export function drawNova(ctx: CanvasRenderingContext2D, st: EmberStage, ph: Phoenix, t: number, fade: number): void {
  if (t < NOVA_AT) return
  const lt = t - NOVA_AT
  ctx.globalCompositeOperation = 'lighter'
  const a = phoenixAt(t) * fade
  if (a > 0.002) {
    // As asas abertas cobrem a tela (no celular, pela altura).
    const s = (Math.max(st.w * 1.15, st.h * 0.9) / ph.size) * (0.7 + 0.4 * easeOut(prog(lt, 0, 800)))
    drawSoft(ctx, '#7c3aed', st.cx, st.ny, st.reach * 0.9, a * 0.45, 0.7)
    stamp(ctx, ph.bird, st.cx, st.ny - st.fontPx * 0.1 - lt * 0.04 * st.unit, 0, s, a)
    drawSoft(ctx, '#fff7d6', st.cx, st.ny, st.fontPx * 0.9, a * 0.7)
  }
  drawArcs(ctx, st, ph.tex.fire, lt, fade)
  const f = flashAt(t, NOVA_AT, 300)
  if (f > 0) drawSoft(ctx, '#fff7d6', st.cx, st.ny, st.reach * 1.6, f * fade)
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** A onda de fogo em arcos rasgados (traço irregular) com chamas na frente. */
function drawArcs(ctx: CanvasRenderingContext2D, st: EmberStage, fire: CanvasPattern | null, lt: number, fade: number): void {
  ctx.lineCap = 'round'
  for (let i = 0; i < ARCS.length; i++) {
    const [from, span, speed, off] = ARCS[i]
    const p = prog(lt * speed, 0, 760)
    if (p <= 0 || p >= 1) continue
    const R = st.fontPx * 0.5 + easeOut(p) * st.reach * 1.05
    const a = (1 - p) * fade
    const x = st.cx + off * st.fontPx
    const y = st.ny + off * st.fontPx * 0.5
    // Faixas com a textura do fogo, da larga e fraca à fina: borda macia e rasgada pelo turbilhão.
    ctx.beginPath()
    ctx.ellipse(x, y, R, R * 0.82, 0, from + p * 0.3, from + span * (1 - 0.3 * p))
    ctx.strokeStyle = fire ?? '#f97316'
    for (let L = 0; L < ARC_BANDS.length; L += 2) {
      ctx.globalAlpha = ARC_BANDS[L + 1] * a
      ctx.lineWidth = ARC_BANDS[L] * st.unit * (1 - 0.5 * p)
      ctx.stroke()
    }
  }
}
