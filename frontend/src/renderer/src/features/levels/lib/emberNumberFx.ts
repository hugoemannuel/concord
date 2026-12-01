import { drawGlow, prog } from './sceneKit'
import { stamp, type Sprite } from './sceneSprite'
import type { EmberStage } from './emberStage'
import type { EmberTex } from './emberTextures'
import { COOL } from './emberTimeline'

/**
 * Os efeitos do 60 esfriando: a crosta escura rachando e caindo em lascas,
 * a baforada de vapor e o fogo correndo por dentro do rubi (a textura do fogo
 * recortada pelo número num canvas de trabalho alocado uma vez).
 */

const FLAKES = 16
const STEAM = 7
const CRUST_FROM = COOL[0] + 250
const STEAM_FROM = COOL[0] + 120

interface Work {
  canvas: HTMLCanvasElement
  g: CanvasRenderingContext2D
  fire: CanvasPattern | null
}

export interface NumberFx {
  work: Work | null
  /** Lascas: x, y (relativos ao centro do número), tamanho, giro, deriva. */
  flakes: Float32Array
  tex: EmberTex
}

export function makeNumberFx(W: number, H: number, tex: EmberTex, r: () => number, res: number): NumberFx {
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(W * res)
  canvas.height = Math.ceil(H * res)
  const g = canvas.getContext('2d')
  const flakes = new Float32Array(FLAKES * 5)
  for (let i = 0; i < FLAKES; i++) {
    flakes[i * 5] = (r() - 0.5) * W * 0.75
    flakes[i * 5 + 1] = (r() - 0.5) * H * 0.55
    flakes[i * 5 + 2] = 0.5 + r()
    flakes[i * 5 + 3] = r() * 6
    flakes[i * 5 + 4] = (r() - 0.5) * 0.12
  }
  return { work: g ? { canvas, g, fire: g.createPattern(tex.fireTile, 'repeat') } : null, flakes, tex }
}

/** Fogo correndo por dentro do rubi: textura recortada pelo número, somada. */
export function drawInnerFire(ctx: CanvasRenderingContext2D, fx: NumberFx, mask: Sprite, x: number, y: number, t: number, a: number): void {
  const w = fx.work
  if (!w || !mask.canvas || a <= 0.01) return
  const cw = w.canvas.width
  const ch = w.canvas.height
  w.g.globalCompositeOperation = 'source-over'
  w.g.clearRect(0, 0, cw, ch)
  w.g.drawImage(mask.canvas, 0, 0, cw, ch)
  w.g.globalCompositeOperation = 'source-in'
  const oy = (t * 0.05) % 256
  w.g.save()
  w.g.translate(0, -oy)
  w.g.fillStyle = w.fire ?? '#f97316'
  w.g.fillRect(0, 0, cw, ch + 256)
  w.g.restore()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = a
  ctx.drawImage(w.canvas, x + mask.x, y + mask.y, mask.w, mask.h)
  ctx.globalCompositeOperation = 'source-over'
}

/** A crosta rachando e caindo em lascas escuras de borda acesa. */
export function drawFlakes(ctx: CanvasRenderingContext2D, st: EmberStage, fx: NumberFx, x: number, y: number, t: number, a: number): void {
  if (t < CRUST_FROM || a <= 0.01) return
  const u = st.unit
  for (let i = 0; i < FLAKES; i++) {
    const lt = t - CRUST_FROM - i * 30
    if (lt < 0 || lt > 700) continue
    const f = i * 5
    const px = x + fx.flakes[f] + fx.flakes[f + 4] * lt * u
    const py = y + fx.flakes[f + 1] + 0.0009 * lt * lt * u
    const s = fx.flakes[f + 2] * 7 * u
    const rot = fx.flakes[f + 3] + lt * 0.01
    const k = a * (1 - lt / 700)
    ctx.globalCompositeOperation = 'lighter'
    drawGlow(ctx, '#ea580c', px, py, s * 2.2, k * 0.7)
    ctx.globalCompositeOperation = 'source-over'
    ctx.save()
    ctx.translate(px, py)
    ctx.rotate(rot)
    ctx.globalAlpha = k
    ctx.fillStyle = '#1c0806'
    ctx.beginPath()
    ctx.moveTo(-s, -s * 0.4)
    ctx.lineTo(s * 0.6, -s * 0.7)
    ctx.lineTo(s, s * 0.3)
    ctx.lineTo(-s * 0.3, s * 0.6)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
  ctx.globalAlpha = 1
}

/** A baforada de vapor subindo do metal quando ele esfria. */
export function drawSteam(ctx: CanvasRenderingContext2D, st: EmberStage, fx: NumberFx, x: number, y: number, t: number, a: number): void {
  const p = prog(t, STEAM_FROM, STEAM_FROM + 1100)
  if (p <= 0 || p >= 1 || a <= 0.01) return
  for (let i = 0; i < STEAM; i++) {
    const ph = Math.min(1, p * 1.4 - i * 0.05)
    if (ph <= 0) continue
    const px = x + (i - (STEAM - 1) / 2) * st.fontPx * 0.2 + Math.sin(ph * 4 + i) * st.fontPx * 0.08
    const py = y - st.fontPx * (0.2 + 0.9 * ph)
    stamp(ctx, fx.tex.steam, px, py, i + ph, (st.fontPx / 128) * (0.45 + 0.8 * ph), a * Math.sin(ph * Math.PI) * 0.5)
  }
}
