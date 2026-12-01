import { clamp01, sparkle } from './sceneKit'
import { drawSoft } from './emberGlow'
import { blit, makeSprite, type Sprite } from './sceneSprite'
import { drawFlakes, drawInnerFire, drawSteam, makeNumberFx, type NumberFx } from './emberNumberFx'
import type { EmberStage } from './emberStage'
import type { EmberTex } from './emberTextures'
import { surfaceY } from './emberPour'
import { coolAt, EMBER_MS, EMBER_TITLE_MS, POUR, pulseAt } from './emberTimeline'
import { titlePop } from './tideTimeline'

/**
 * O 60 da forja: o molde vazio (a cavidade com a borda acesa), o metal
 * branco subindo com a superfície ondulando, e depois o esfriamento do
 * branco para o laranja com crosta e para o rubi facetado. Quatro peças
 * pré-desenhadas; por quadro só o recorte e os alfas mudam.
 */

const FONT = "'Outfit Variable', 'Noto Sans', 'Helvetica Neue', Arial, sans-serif"
const RES = 1.25
const WAVES = 14
const RUBY = ['#7f1d1d', '#991b1b', '#b91c1c', '#dc2626', '#ef4444', '#f87171']

export interface EmberNumber {
  W: number
  H: number
  mold: Sprite
  hot: Sprite
  warm: Sprite
  ruby: Sprite
  fx: NumberFx
}

function glyph(g: CanvasRenderingContext2D, fontPx: number): void {
  g.font = `700 ${fontPx}px ${FONT}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  if ('letterSpacing' in g) g.letterSpacing = `${-0.025 * fontPx}px`
}

function paintMold(g: CanvasRenderingContext2D, text: string, f: number): void {
  glyph(g, f)
  g.lineJoin = 'round'
  g.strokeStyle = '#2a0f0a'
  g.lineWidth = f * 0.1
  g.strokeText(text, 0, 0)
  g.fillStyle = '#080303'
  g.fillText(text, 0, 0)
  g.strokeStyle = '#9a3412'
  g.lineWidth = f * 0.012
  g.strokeText(text, 0, 0)
}

function paintHot(g: CanvasRenderingContext2D, text: string, f: number): void {
  glyph(g, f)
  const grad = g.createLinearGradient(0, -f * 0.4, 0, f * 0.4)
  grad.addColorStop(0, '#ffffff')
  grad.addColorStop(0.55, '#fff7d6')
  grad.addColorStop(1, '#fde68a')
  g.shadowColor = '#fbbf24'
  g.shadowBlur = f * 0.12
  g.fillStyle = grad
  g.fillText(text, 0, 0)
}

/** Laranja com a crosta escura rachando (a textura de lava recortada pelo número). */
function paintWarm(g: CanvasRenderingContext2D, text: string, f: number, lavaTile: HTMLCanvasElement): void {
  glyph(g, f)
  g.shadowColor = '#ea580c'
  g.shadowBlur = f * 0.1
  g.fillStyle = '#c2410c'
  g.fillText(text, 0, 0)
  g.shadowBlur = 0
  g.globalCompositeOperation = 'source-atop'
  g.save()
  g.scale(0.7, 0.7)
  g.fillStyle = g.createPattern(lavaTile, 'repeat') ?? '#f97316'
  g.fillRect(-f * 2, -f * 2, f * 4, f * 4)
  g.restore()
  g.fillStyle = 'rgba(60,14,6,.25)'
  g.fillRect(-f * 2, -f * 2, f * 4, f * 4)
  g.globalCompositeOperation = 'source-over'
}

function facet(g: CanvasRenderingContext2D, px: Float32Array, py: Float32Array, a: number, b: number, c: number, color: string): void {
  g.beginPath()
  g.moveTo(px[a], py[a])
  g.lineTo(px[b], py[b])
  g.lineTo(px[c], py[c])
  g.closePath()
  g.fillStyle = color
  g.fill()
  g.stroke()
}

/** Rubi lapidado: triângulos de tons de rubi, arestas claras e brilho em cima. */
function paintRuby(g: CanvasRenderingContext2D, text: string, f: number, W: number, H: number, r: () => number): void {
  glyph(g, f)
  g.fillStyle = '#991b1b'
  g.fillText(text, 0, 0)
  g.globalCompositeOperation = 'source-atop'
  const step = f * 0.17
  const cols = Math.ceil(W / step) + 2
  const rows = Math.ceil(H / step) + 2
  const px = new Float32Array(cols * rows)
  const py = new Float32Array(cols * rows)
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      px[j * cols + i] = -W / 2 + (i - 0.5) * step + (r() - 0.5) * step * 0.7
      py[j * cols + i] = -H / 2 + (j - 0.5) * step + (r() - 0.5) * step * 0.7
    }
  }
  g.lineWidth = 1
  g.strokeStyle = 'rgba(254,202,202,.35)'
  for (let j = 0; j < rows - 1; j++) {
    for (let i = 0; i < cols - 1; i++) {
      const a = j * cols + i
      facet(g, px, py, a, a + 1, a + cols, RUBY[Math.floor(r() * RUBY.length)])
      facet(g, px, py, a + 1, a + cols + 1, a + cols, RUBY[Math.floor(r() * RUBY.length)])
    }
  }
  const shine = g.createLinearGradient(0, -f * 0.45, 0, f * 0.1)
  shine.addColorStop(0, 'rgba(255,255,255,.45)')
  shine.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = shine
  g.fillRect(-W / 2, -H / 2, W, H)
  g.globalCompositeOperation = 'source-over'
  g.lineJoin = 'round'
  g.strokeStyle = 'rgba(254,202,202,.55)'
  g.lineWidth = f * 0.012
  g.strokeText(text, 0, 0)
}

export function makeEmberNumber(st: EmberStage, level: number, r: () => number, tex: EmberTex): EmberNumber {
  const text = String(level)
  const f = st.fontPx
  const W = Math.ceil(f * (0.62 * text.length + 0.5))
  const H = Math.ceil(f * 1.2)
  const sprite = (paint: (g: CanvasRenderingContext2D) => void): Sprite =>
    makeSprite(-W / 2, -H / 2, W, H, RES, paint)
  return {
    W,
    H,
    mold: sprite((g) => paintMold(g, text, f)),
    hot: sprite((g) => paintHot(g, text, f)),
    warm: sprite((g) => paintWarm(g, text, f, tex.lavaTile)),
    ruby: sprite((g) => paintRuby(g, text, f, W, H, r)),
    fx: makeNumberFx(W, H, tex, r, RES)
  }
}

/** Recorte do metal subindo: tudo abaixo da superfície ondulada. */
function clipMetal(ctx: CanvasRenderingContext2D, st: EmberStage, num: EmberNumber, t: number): void {
  const sy = surfaceY(st, t) - st.ny
  ctx.beginPath()
  ctx.moveTo(-num.W / 2, num.H / 2)
  for (let i = 0; i <= WAVES; i++) {
    const x = -num.W / 2 + (num.W * i) / WAVES
    ctx.lineTo(x, sy + Math.sin(i * 1.3 + t * 0.025) * 3 * st.unit)
  }
  ctx.lineTo(num.W / 2, num.H / 2)
  ctx.closePath()
  ctx.clip()
}

/** Brilho atrás do número: amarelo, laranja e rubi conforme esfria, pulsando no fim. */
function heatGlow(ctx: CanvasRenderingContext2D, st: EmberStage, c: number, t: number, a: number): void {
  ctx.globalCompositeOperation = 'lighter'
  const r = st.fontPx * 1.5
  drawSoft(ctx, '#fbbf24', st.cx, st.ny, r, a * 0.7 * (1 - c), 0.8)
  drawSoft(ctx, '#dc2626', st.cx, st.ny, r * 1.15, a * (0.35 + 0.35 * c + 0.3 * pulseAt(t)), 0.8)
  ctx.globalCompositeOperation = 'source-over'
}

export function drawEmberNumber(ctx: CanvasRenderingContext2D, st: EmberStage, num: EmberNumber, t: number, fade: number): void {
  if (t < POUR[0] - 200) return
  const pop = titlePop(t, EMBER_TITLE_MS, EMBER_MS)
  const out = t > EMBER_TITLE_MS + 400 ? 1 - pop.alpha : 0
  const a = fade * (1 - out)
  if (a <= 0.002) return
  const c = coolAt(t)
  const c1 = clamp01(c * 2)
  const c2 = clamp01(c * 2 - 1)
  heatGlow(ctx, st, c, t, a * clamp01((t - POUR[0]) / 300))
  ctx.save()
  ctx.translate(st.cx, st.ny - pop.lift)
  ctx.globalAlpha = a
  if (t < EMBER_TITLE_MS) blit(ctx, num.mold)
  ctx.save()
  if (t < EMBER_TITLE_MS) clipMetal(ctx, st, num, t)
  if (c2 > 0) {
    ctx.globalAlpha = a * c2
    blit(ctx, num.ruby)
  }
  if (c1 > 0 && c2 < 1) {
    ctx.globalAlpha = a * c1 * (1 - c2)
    blit(ctx, num.warm)
  }
  if (c1 < 1) {
    ctx.globalAlpha = a * (1 - c1)
    blit(ctx, num.hot)
  }
  ctx.restore()
  ctx.restore()
  const y = st.ny - pop.lift
  drawInnerFire(ctx, num.fx, num.ruby, st.cx, y, t, a * c2 * (0.35 + 0.25 * Math.sin(t * 0.006)))
  drawFlakes(ctx, st, num.fx, st.cx, y, t, a)
  drawSteam(ctx, st, num.fx, st.cx, y, t, a)
  if (c2 > 0.5) {
    const g = (t * 0.0011) % 1
    sparkle(ctx, st.cx + num.W * (0.38 - 0.7 * g), st.ny - st.fontPx * 0.3, st.fontPx * 0.12 * Math.sin(g * Math.PI), '#ffffff', a * c2, t * 0.002)
  }
  ctx.globalAlpha = 1
}
