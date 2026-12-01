import { hexA, prog, window4 } from './sceneKit'
import { makeSprite, type Sprite } from './sceneSprite'
import { bloom, EMBER, HOT, ORANGE, PALE, type VoidArt } from './voidArt'
import type { VoidStage } from './voidStage'
import { QUASAR_MS, VOID_MS, VOID_TITLE_MS } from './voidTimeline'
import { titlePop } from './tideTimeline'

/**
 * O 80 de obsidiana do marco 80: corpo de vidro vulcânico escuro (brilho
 * violeta, reflexo, fraturas em concha) com a borda incandescente, que nasce
 * branca de quente, esfria para laranja e reacende no quasar. Pré-desenhado
 * uma vez; entra igual ao título em DOM.
 */

const FONT = "'Outfit Variable', 'Noto Sans', 'Helvetica Neue', Arial, sans-serif"
const RES = 1.5

export interface VoidNumber {
  body: Sprite
  rim: Sprite
  font: string
  text: string
  /** Pontos do contorno (relativos ao centro), para a matéria pousar. */
  outline: Float32Array
}

function textStyle(g: CanvasRenderingContext2D, font: string, fontPx: number): void {
  g.font = font
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  if ('letterSpacing' in g) g.letterSpacing = `${-0.025 * fontPx}px`
}

function paintBody(
  g: CanvasRenderingContext2D,
  text: string,
  font: string,
  fontPx: number,
  r: () => number
): void {
  textStyle(g, font, fontPx)
  const fill = g.createLinearGradient(0, -fontPx * 0.45, 0, fontPx * 0.45)
  fill.addColorStop(0, '#2c2858')
  fill.addColorStop(0.45, '#0e0c22')
  fill.addColorStop(1, '#040309')
  g.fillStyle = fill
  g.fillText(text, 0, 0)
  g.globalCompositeOperation = 'source-atop'
  const sheen = g.createRadialGradient(
    -fontPx * 0.35,
    -fontPx * 0.35,
    0,
    -fontPx * 0.35,
    -fontPx * 0.35,
    fontPx * 0.8
  )
  sheen.addColorStop(0, hexA(PALE, 0.45))
  sheen.addColorStop(1, hexA(PALE, 0))
  g.fillStyle = sheen
  g.fillRect(-fontPx * 1.5, -fontPx, fontPx * 3, fontPx * 2)
  // Fraturas em concha: arcos finos de vidro.
  for (let i = 0; i < 26; i++) {
    g.strokeStyle = hexA(i % 4 === 0 ? '#e0e7ff' : PALE, 0.08 + r() * 0.2)
    g.lineWidth = 0.6 + r() * 1.4
    const x = (r() - 0.5) * fontPx * 1.2
    const y = (r() - 0.5) * fontPx * 0.8
    const a = r() * Math.PI * 2
    g.beginPath()
    g.ellipse(
      x,
      y,
      fontPx * (0.06 + r() * 0.16),
      fontPx * (0.03 + r() * 0.08),
      a,
      0,
      Math.PI * (0.5 + r() * 0.7)
    )
    g.stroke()
  }
  // Reflexo diagonal no alto e a luz quente vinda de baixo.
  g.save()
  g.transform(1, 0, -0.5, 1, 0, 0)
  g.fillStyle = 'rgba(255,255,255,.13)'
  g.fillRect(-fontPx * 0.7, -fontPx * 0.42, fontPx * 1.8, fontPx * 0.12)
  g.restore()
  const warm = g.createLinearGradient(0, fontPx * 0.1, 0, fontPx * 0.45)
  warm.addColorStop(0, hexA(EMBER, 0))
  warm.addColorStop(1, hexA(EMBER, 0.35))
  g.fillStyle = warm
  g.fillRect(-fontPx * 1.5, 0, fontPx * 3, fontPx)
  g.strokeStyle = hexA(PALE, 0.55)
  g.lineWidth = fontPx * 0.025
  g.strokeText(text, 0, 0)
  g.globalCompositeOperation = 'source-over'
}

function paintRim(g: CanvasRenderingContext2D, text: string, font: string, fontPx: number): void {
  textStyle(g, font, fontPx)
  g.lineJoin = 'round'
  g.shadowColor = EMBER
  g.shadowBlur = fontPx * 0.12
  g.strokeStyle = ORANGE
  g.lineWidth = fontPx * 0.04
  g.strokeText(text, 0, 0)
  g.shadowBlur = 0
  g.strokeStyle = HOT
  g.lineWidth = fontPx * 0.011
  g.strokeText(text, 0, 0)
}

/** Pontos da borda de uma máscara RGBA (alfa > 140), varrendo de `step` em `step`: [x0, y0, x1, y1…]. */
export function edgePoints(
  data: ArrayLike<number>,
  cw: number,
  ch: number,
  step: number
): number[] {
  const on = (x: number, y: number): boolean =>
    x >= 0 && y >= 0 && x < cw && y < ch && data[(y * cw + x) * 4 + 3] > 140
  const found: number[] = []
  for (let y = 0; y < ch; y += step) {
    for (let x = 0; x < cw; x += step) {
      if (!on(x, y)) continue
      if (on(x - step, y) && on(x + step, y) && on(x, y - step) && on(x, y + step)) continue
      found.push(x, y)
    }
  }
  return found
}

/** `count` pontos espalhados (salto primo) entre os achados, na escala e no lugar da peça. */
export function spreadPoints(
  found: number[],
  count: number,
  scale: number,
  ox: number,
  oy: number
): Float32Array {
  const pts = found.length / 2
  const out = new Float32Array(pts ? count * 2 : 0)
  for (let i = 0; pts && i < count; i++) {
    const k = ((i * 7919) % pts) * 2
    out[i * 2] = found[k] / scale + ox
    out[i * 2 + 1] = found[k + 1] / scale + oy
  }
  return out
}

/** Contorno do número lido do pré-desenho, relativo ao centro (vazio sem pixels). */
function findOutline(sp: Sprite, count: number): Float32Array {
  const c = sp.canvas
  const data = c?.getContext('2d')?.getImageData(0, 0, c.width, c.height).data as
    Uint8ClampedArray | undefined
  if (!c || !data) return new Float32Array(0)
  const found = edgePoints(data, c.width, c.height, Math.max(2, Math.round(c.width / 90)))
  return spreadPoints(found, count, RES, sp.x, sp.y)
}

export function makeVoidNumber(
  st: VoidStage,
  level: number,
  count: number,
  r: () => number
): VoidNumber {
  const text = String(level)
  const font = `700 ${st.fontPx}px ${FONT}`
  const W = Math.ceil(st.fontPx * (0.62 * text.length + 0.6))
  const H = Math.ceil(st.fontPx * 1.4)
  const body = makeSprite(-W / 2, -H / 2, W, H, RES, (g) => paintBody(g, text, font, st.fontPx, r))
  const rim = makeSprite(-W / 2, -H / 2, W, H, RES, (g) => paintRim(g, text, font, st.fontPx))
  return { body, rim, font, text, outline: findOutline(body, count) }
}

/** Calor da borda: branca ao nascer, esfria, reacende no quasar. */
export const heatAt = (t: number): number =>
  Math.min(
    1.6,
    1.6 -
      0.9 * prog(t, VOID_TITLE_MS, VOID_TITLE_MS + 700) +
      0.9 * window4(t, QUASAR_MS, QUASAR_MS + 40, QUASAR_MS + 150, QUASAR_MS + 900)
  )

function blit(ctx: CanvasRenderingContext2D, sp: Sprite): void {
  if (sp.canvas) ctx.drawImage(sp.canvas, sp.x, sp.y, sp.w, sp.h)
  else sp.paint(ctx)
}

export function drawVoidNumber(
  ctx: CanvasRenderingContext2D,
  st: VoidStage,
  art: VoidArt,
  num: VoidNumber,
  t: number,
  fade: number
): void {
  const pop = titlePop(t, VOID_TITLE_MS, VOID_MS)
  const alpha = pop.alpha * fade
  if (alpha <= 0.002) return
  const heat = heatAt(t)
  const y = st.ny - pop.lift
  ctx.globalCompositeOperation = 'lighter'
  bloom(ctx, art.hot, st.cx, y, st.fontPx * 1.1, 0.25 * alpha * heat)
  bloom(ctx, art.pale, st.cx, y, st.fontPx * 1.5, 0.2 * alpha)
  ctx.globalCompositeOperation = 'source-over'
  ctx.save()
  ctx.translate(st.cx, y)
  ctx.scale(pop.scale, pop.scale)
  ctx.globalAlpha = alpha
  blit(ctx, num.body)
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = alpha * Math.min(1, heat)
  blit(ctx, num.rim)
  if (heat > 1) {
    ctx.globalAlpha = alpha * (heat - 1)
    blit(ctx, num.rim)
  }
  ctx.restore()
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
}
