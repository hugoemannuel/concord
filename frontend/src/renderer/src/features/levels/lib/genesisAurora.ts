import { RAIN_TILE } from './genesisArt'
import { bake, type Bakery } from './genesisBake'
import { makeNoise, makeTex, ridged, smooth, type Tex } from './genesisNoise'
import type { GenesisStage } from './genesisStage'
import { auroraAt, RAIN_FROM, rainAt } from './genesisTimeline'
import { drawGlow, sparkle } from './sceneKit'

/**
 * O fim do marco 90: a aurora desce em cortinas rosa e ouro (uma textura
 * pintada pixel a pixel, desenhada em faixas verticais que ondulam) e chove
 * ouro (dois ladrilhos de poeira em paralaxe e flocos grandes cintilando).
 */

const AW = 512
const AH = 256
const STRIPS = 40

/** Cor da cortina pela altura acima da borda de baixo: ouro, rosa e violeta. */
function curtainColor(h: number, out: number[]): number[] {
  const g = smooth(0, 0.12, h)
  const v = smooth(0.12, 0.55, h)
  out[0] = 253 + (236 - 253) * g + (124 - 236) * v
  out[1] = 224 + (72 - 224) * g + (58 - 72) * v
  out[2] = 140 + (153 - 140) * g + (237 - 153) * v
  return out
}

function paintAurora(bakery: Bakery, r: () => number): Tex | null {
  const n = makeNoise(r)
  const power = new Float32Array(AW)
  const edge = new Float32Array(AW)
  const rays = new Float32Array(AW)
  for (let x = 0; x < AW; x++) {
    const u = x / AW
    power[x] = 0.25 + 0.75 * ridged(n, u * 4, 3.3, 3)
    // A barra da cortina ondula em curvas largas (não é uma faixa reta).
    edge[x] = AH * (0.66 + 0.22 * Math.sin(u * Math.PI * 2.2 + 0.6) * (0.6 + 0.8 * n(u * 3, 8.1)))
    rays[x] = 0.72 + 0.28 * n(u * 38, 1.7)
  }
  const c = [0, 0, 0]
  return bake(bakery, makeTex(AW, AH), (y, d, w) => {
    for (let x = 0; x < w; x++) {
      const above = edge[x] - y
      const v = above >= 0 ? Math.exp(-above / (AH * 0.26)) : Math.exp(above / (AH * 0.03))
      curtainColor(Math.max(0, above) / AH, c)
      const i = (y * w + x) * 4
      d[i] = c[0]
      d[i + 1] = c[1]
      d[i + 2] = c[2]
      d[i + 3] = Math.min(255, power[x] * v * rays[x] * 300)
    }
  })
}

export interface Aurora {
  tex: Tex | null
  /** Flocos grandes da chuva (partículas). */
  fx: Float32Array
  fv: Float32Array
}

export function makeAurora(r: () => number, flakes: number, bakery: Bakery): Aurora {
  const fx = new Float32Array(flakes)
  const fv = new Float32Array(flakes)
  for (let i = 0; i < flakes; i++) {
    fx[i] = r()
    fv[i] = 0.25 + r() * 0.35
  }
  return { tex: paintAurora(bakery, r), fx, fv }
}

/** Uma camada da cortina: faixas verticais com a dobra correndo. */
function curtain(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  tex: Tex,
  t: number,
  k: number,
  phase: number,
  height: number,
  alpha: number
): void {
  const H = st.h * height
  const top = -H + (st.h * 0.42 + H * 0.12) * k - H * 0.08
  // No celular (tela em pé) só um pedaço da textura: as dobras ficam largas.
  const sw = (AW * Math.min(1, Math.max(0.45, (st.w / st.h) * 1.3))) / STRIPS
  const dw = (st.w * 1.2) / STRIPS
  ctx.globalAlpha = alpha
  for (let j = 0; j < STRIPS; j++) {
    const fold =
      Math.sin(j * 0.24 + phase + t * 0.0022) * st.h * 0.06 +
      Math.sin(j * 0.55 - t * 0.0013) * st.h * 0.02
    // Faixas encostadas sem sobrepor (somadas, a sobra viraria um risco claro).
    const x0 = Math.round(j * dw)
    const x1 = Math.round((j + 1) * dw)
    ctx.drawImage(tex.canvas, j * sw, 0, sw, AH, x0 - st.w * 0.1, top + fold, x1 - x0, H)
  }
}

export function drawAurora(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  au: Aurora,
  t: number
): void {
  const k = auroraAt(t)
  if (k <= 0.002 || !au.tex) return
  ctx.globalCompositeOperation = 'lighter'
  curtain(ctx, st, au.tex, t, k, 0, 0.8, 0.85 * k)
  ctx.save()
  ctx.translate(st.w, 0)
  ctx.scale(-1, 1)
  curtain(ctx, st, au.tex, t * 1.3, k, 2.1, 0.95, 0.5 * k)
  ctx.restore()
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}

/** Um ladrilho de poeira caindo na velocidade e escala da sua profundidade. */
function rainLayer(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  pattern: CanvasPattern,
  t: number,
  scale: number,
  speed: number,
  alpha: number
): void {
  const tile = RAIN_TILE * scale
  const off = ((t - RAIN_FROM) * speed * st.unit) % tile
  ctx.save()
  ctx.translate(0, off - tile)
  ctx.scale(scale, scale)
  ctx.globalAlpha = alpha
  ctx.fillStyle = pattern
  ctx.fillRect(0, 0, st.w / scale + RAIN_TILE, (st.h + tile * 2) / scale)
  ctx.restore()
}

export function drawRain(
  ctx: CanvasRenderingContext2D,
  st: GenesisStage,
  au: Aurora,
  pattern: CanvasPattern | null,
  t: number
): void {
  const k = rainAt(t)
  if (k <= 0.002) return
  ctx.globalCompositeOperation = 'lighter'
  if (pattern) {
    rainLayer(ctx, st, pattern, t, 1, 0.22, 0.55 * k)
    rainLayer(ctx, st, pattern, t + 400, 1.7, 0.42, 0.6 * k)
  }
  const u = st.unit
  for (let i = 0; i < au.fx.length; i++) {
    const fall = (t - RAIN_FROM) * au.fv[i] * u + au.fx[(i + 3) % au.fx.length] * st.h
    const y = (fall % (st.h + 60)) - 30
    const x = au.fx[i] * st.w + Math.sin(t * 0.003 + i * 1.9) * 14 * u
    drawGlow(ctx, '#fde68a', x, y, 12 * u, 0.8 * k)
    sparkle(ctx, x, y, 9 * u, '#ffffff', k, t * 0.006 + i)
  }
  ctx.globalCompositeOperation = 'source-over'
  ctx.globalAlpha = 1
}
