/**
 * Ruído de valor com semente para as texturas do marco 90 (nebulosas, aurora,
 * planetas): calculado só na montagem, pixel a pixel, nunca por quadro.
 */

export type Noise2 = (x: number, y: number) => number

const fade = (t: number): number => t * t * t * (t * (t * 6 - 15) + 10)

/** Ruído de valor 2D em [0, 1], liso e repetível pela semente. */
export function makeNoise(r: () => number): Noise2 {
  const perm = new Uint8Array(512)
  const val = new Float32Array(256)
  for (let i = 0; i < 256; i++) {
    perm[i] = i
    val[i] = r()
  }
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(r() * (i + 1))
    const tmp = perm[i]
    perm[i] = perm[j]
    perm[j] = tmp
  }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i]
  return (x, y) => {
    const xf = Math.floor(x)
    const yf = Math.floor(y)
    const xi = xf & 255
    const yi = yf & 255
    const u = fade(x - xf)
    const v = fade(y - yf)
    const a = val[perm[perm[xi] + yi]]
    const b = val[perm[perm[xi + 1] + yi]]
    const c = val[perm[perm[xi] + yi + 1]]
    const d = val[perm[perm[xi + 1] + yi + 1]]
    const top = a + (b - a) * u
    return top + (c + (d - c) * u - top) * v
  }
}

/** Soma de oitavas (fBm) em [0, 1]. */
export function fbm(n: Noise2, x: number, y: number, octaves: number): number {
  let sum = 0
  let amp = 0.5
  let norm = 0
  let f = 1
  for (let o = 0; o < octaves; o++) {
    sum += amp * n(x * f + o * 17.3, y * f - o * 9.1)
    norm += amp
    amp *= 0.5
    f *= 2.03
  }
  return sum / norm
}

/** fBm "em crista" (filamentos finos) em [0, 1]. */
export function ridged(n: Noise2, x: number, y: number, octaves: number): number {
  let sum = 0
  let amp = 0.5
  let norm = 0
  let f = 1
  for (let o = 0; o < octaves; o++) {
    const v = 1 - Math.abs(2 * n(x * f + o * 31.7, y * f + o * 5.3) - 1)
    sum += amp * v * v
    norm += amp
    amp *= 0.5
    f *= 2.1
  }
  return sum / norm
}

export const smooth = (a: number, b: number, x: number): number => {
  const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a)
  return t * t * (3 - 2 * t)
}

/** Canvas escondido de textura (null sem contexto 2D: a cena pula a peça). */
export interface Tex {
  canvas: HTMLCanvasElement
  g: CanvasRenderingContext2D
  w: number
  h: number
}

export function makeTex(w: number, h: number): Tex | null {
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.ceil(w))
  canvas.height = Math.max(1, Math.ceil(h))
  const g = canvas.getContext('2d')
  if (!g) return null
  return { canvas, g, w: canvas.width, h: canvas.height }
}

/** Pixels que a textura escreve (null se o contexto não dá ImageData, como nos testes). */
export function pixels(tex: Tex): ImageData | null {
  const img = tex.g.createImageData(tex.w, tex.h) as ImageData | undefined
  return img && img.data && img.data.length === tex.w * tex.h * 4 ? img : null
}
