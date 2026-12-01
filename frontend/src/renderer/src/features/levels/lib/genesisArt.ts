import { bake, type Bakery } from './genesisBake'
import {
  fbm,
  makeNoise,
  makeTex,
  pixels,
  ridged,
  smooth,
  type Noise2,
  type Tex
} from './genesisNoise'
import type { GenesisStage } from './genesisStage'
import { drawGlow, sparkle } from './sceneKit'

/**
 * Texturas do fundo do marco 90, feitas uma vez na montagem: três camadas de
 * estrelas que se repetem (padrões), a nebulosa (miolo colorido, filamentos e
 * poeira escura) calculada pixel a pixel com ruído, e o ladrilho da chuva de
 * ouro. Por quadro a cena só copia.
 */

export const STAR_TILE = 512
export const RAIN_TILE = 256

/** Cores de estrela (temperaturas). */
const STAR_COLORS = ['#ffffff', '#dbe8ff', '#fff1c4', '#ffd0e6', '#c9d6ff'] as const

export interface GenesisArt {
  stars: (CanvasPattern | null)[]
  rain: CanvasPattern | null
  /** Granulado fino na resolução da tela (quebra os degraus dos degradês escuros ampliados). */
  grain: CanvasPattern | null
  /** Miolo da nebulosa (opaco), filamentos (somados) e poeira escura. */
  deep: Tex | null
  fil: Tex | null
  dust: Tex | null
  /** As texturas cobrem a tela inteira com folga (escala do desenho). */
  cover: number
}

function starTile(r: () => number, layer: number): Tex | null {
  const tex = makeTex(STAR_TILE, STAR_TILE)
  if (!tex) return null
  const g = tex.g
  const n = [900, 190, 34][layer]
  for (let i = 0; i < n; i++) {
    const x = 12 + r() * (STAR_TILE - 24)
    const y = 12 + r() * (STAR_TILE - 24)
    const color = STAR_COLORS[Math.floor(r() * STAR_COLORS.length)]
    const m = r()
    g.globalAlpha = layer === 0 ? 0.18 + 0.55 * m : 0.45 + 0.55 * m
    g.fillStyle = color
    const s = layer === 0 ? 1 : 1 + Math.round(m * 1.2)
    g.fillRect(Math.round(x), Math.round(y), s, s)
    if (layer >= 1 && m > 0.75) drawGlow(g, color, x + s / 2, y + s / 2, 3 + 5 * m, 0.35)
    if (layer === 2) {
      drawGlow(g, color, x, y, 5 + 7 * m, 0.55)
      if (m > 0.6) sparkle(g, x, y, 5 + 7 * m, '#ffffff', 0.7)
    }
  }
  g.globalAlpha = 1
  return tex
}

function rainTile(r: () => number): Tex | null {
  const tex = makeTex(RAIN_TILE, RAIN_TILE)
  if (!tex) return null
  const g = tex.g
  for (let i = 0; i < 46; i++) {
    const x = 6 + r() * (RAIN_TILE - 12)
    const y = 10 + r() * (RAIN_TILE - 40)
    const len = 3 + r() * 10
    const color = r() < 0.75 ? '#fde68a' : '#f9a8d4'
    g.globalAlpha = 0.25 + 0.55 * r()
    g.fillStyle = color
    g.fillRect(x, y, 1.2, len)
    g.fillRect(x - 0.6, y + len, 2.4, 2.4)
    if (r() < 0.3) drawGlow(g, color, x, y + len, 4, 0.6)
  }
  g.globalAlpha = 1
  return tex
}

export const GRAIN_TILE = 128

/** Ladrilho de granulado: branco com alfa aleatório bem baixo (somado à cena). */
function grainTile(r: () => number): Tex | null {
  const tex = makeTex(GRAIN_TILE, GRAIN_TILE)
  const img = tex && pixels(tex)
  if (!tex || !img) return tex
  for (let i = 0; i < img.data.length; i += 4)
    put(img.data, i, WHITE, 1, Math.floor(r() * r() * 15))
  tex.g.putImageData(img, 0, 0)
  return tex
}

const WHITE = [255, 255, 255]
const VIOLET = [76, 29, 149]
const PINK = [219, 39, 119]
const GOLD = [253, 224, 130]
const NIGHT = [8, 6, 26]
const BLUE = [99, 102, 241]

/** Escreve um pixel (cor × brilho) na textura. */
function put(d: Uint8ClampedArray, i: number, c: number[], k: number, a: number): void {
  d[i] = Math.min(255, c[0] * k)
  d[i + 1] = Math.min(255, c[1] * k)
  d[i + 2] = Math.min(255, c[2] * k)
  d[i + 3] = a
}

const mix = (a: number[], b: number[], k: number, out: number[]): number[] => {
  out[0] = a[0] + (b[0] - a[0]) * k
  out[1] = a[1] + (b[1] - a[1]) * k
  out[2] = a[2] + (b[2] - a[2]) * k
  return out
}

type Painter = (n: Noise2, x: number, y: number, d: Uint8ClampedArray, i: number) => void

/** Agenda a textura no forno: cada linha chama o pintor em cada pixel (coordenadas de ruído). */
function paint(
  bakery: Bakery,
  tex: Tex | null,
  scale: number,
  n: Noise2,
  painter: Painter
): Tex | null {
  if (!tex) return null
  const sx = (scale * tex.w) / tex.h
  return bake(bakery, tex, (v, d, w) => {
    const y = (v / tex.h) * scale
    for (let u = 0; u < w; u++) painter(n, (u / w) * sx, y, d, (v * w + u) * 4)
  })
}

const tmpA = [0, 0, 0]
const tmpB = [0, 0, 0]

/** Miolo: nuvens dobradas sobre si mesmas (domain warp), violeta → rosa → ouro, sobre o escuro. */
const deepPainter: Painter = (n, x, y, d, i) => {
  const q = fbm(n, x, y, 3)
  const q2 = fbm(n, x + 5.2, y + 1.3, 3)
  const w = fbm(n, x + 2.4 * q, y + 2.4 * q2, 5)
  const hue = fbm(n, x * 0.5 + 11.7, y * 0.5 - 3.1, 2)
  const c = mix(VIOLET, PINK, smooth(0.36, 0.64, hue), tmpA)
  const lit = mix(c, GOLD, smooth(0.66, 0.92, w) * smooth(0.42, 0.78, hue), tmpB)
  const k = smooth(0.4, 0.86, w) ** 2 * 1.15 + 0.12 * smooth(0.3, 0.6, q)
  d[i] = NIGHT[0] + lit[0] * k
  d[i + 1] = NIGHT[1] + lit[1] * k
  d[i + 2] = NIGHT[2] + lit[2] * k + 18 * q
  d[i + 3] = 255
}

/** Filamentos: cristas finas e brilhantes onde há gás. */
const filPainter: Painter = (n, x, y, d, i) => {
  const q = fbm(n, x * 0.7 + 2.1, y * 0.7, 2)
  const f = ridged(n, x * 1.3 + 2.4 * q, y * 1.3 - 1.7 * q, 4)
  const mask = smooth(0.42, 0.72, fbm(n, x * 0.45 - 7.3, y * 0.45 + 2.2, 2))
  const k = f ** 5 * mask
  const c = mix(BLUE, PINK, smooth(0.08, 0.3, k), tmpA)
  put(
    d,
    i,
    mix(c, GOLD, smooth(0.3, 0.7, k) * smooth(0.4, 0.7, q), tmpB),
    1.25,
    Math.min(255, k * 300)
  )
}

/** Poeira escura: faixas pretas que tapam o gás e as estrelas de trás. */
const dustPainter: Painter = (n, x, y, d, i) => {
  const q = fbm(n, x * 0.8 - 4.4, y * 0.8 + 8.8, 2)
  const v = fbm(n, x * 1.4 + 2.5 * q, y * 1.4 + 1.5 * q, 4)
  put(d, i, NIGHT, 1, smooth(0.4, 0.86, v) * 175)
}

export function makeGenesisArt(
  st: GenesisStage,
  r: () => number,
  c0: CanvasRenderingContext2D,
  bakery: Bakery
): GenesisArt {
  const n = makeNoise(r)
  const aspect = st.w / st.h
  const size = (base: number): [number, number] => [base, Math.round(base / aspect)]
  const [dw, dh] = size(aspect >= 1 ? 384 : 220)
  const [fw, fh] = size(aspect >= 1 ? 448 : 260)
  const pattern = (tex: Tex | null): CanvasPattern | null =>
    tex ? c0.createPattern(tex.canvas, 'repeat') : null
  return {
    stars: [0, 1, 2].map((layer) => pattern(starTile(r, layer))),
    rain: pattern(rainTile(r)),
    grain: pattern(grainTile(r)),
    deep: paint(bakery, makeTex(dw, dh), 2.6, n, deepPainter),
    fil: paint(bakery, makeTex(fw, fh), 2.6, n, filPainter),
    dust: paint(bakery, makeTex(dw * 0.8, dh * 0.8), 2.6, n, dustPainter),
    cover: 1.5
  }
}
