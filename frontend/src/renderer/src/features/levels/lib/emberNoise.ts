/**
 * Ruído com semente para as texturas do marco 60 (lava, fogo, rocha, fumaça),
 * calculado só na montagem. Valor interpolado numa grade periódica: com
 * `cells` divisor de 256 o ladrilho emenda sem costura quando repetido.
 */

const GRID = 256

export type Fbm = (u: number, v: number, octaves: number, cells: number) => number

const smooth = (x: number): number => x * x * (3 - 2 * x)

export function makeFbm(r: () => number): Fbm {
  const grid = new Float32Array(GRID * GRID)
  for (let i = 0; i < grid.length; i++) grid[i] = r()
  const at = (x: number, y: number, p: number): number =>
    grid[(((y % p) + p) % p) * GRID + (((x % p) + p) % p)]
  const value = (x: number, y: number, p: number): number => {
    const x0 = Math.floor(x)
    const y0 = Math.floor(y)
    const fx = smooth(x - x0)
    const fy = smooth(y - y0)
    const a = at(x0, y0, p) + (at(x0 + 1, y0, p) - at(x0, y0, p)) * fx
    const b = at(x0, y0 + 1, p) + (at(x0 + 1, y0 + 1, p) - at(x0, y0 + 1, p)) * fx
    return a + (b - a) * fy
  }
  return (u, v, octaves, cells) => {
    let sum = 0
    let amp = 0.5
    let norm = 0
    let p = cells
    for (let o = 0; o < octaves; o++) {
      const q = Math.min(GRID, p)
      sum += amp * value(u * q, v * q, q)
      norm += amp
      amp *= 0.5
      p *= 2
    }
    return sum / norm
  }
}

/** Cor (r, g, b, a de 0 a 255) escrita pelo pintor de pixels. */
export type Rgba = [number, number, number, number]

/**
 * Pinta pixel a pixel num canvas (u, v de 0 a 1). Sem ImageData (testes),
 * não faz nada.
 */
export function paintPixels(
  g: CanvasRenderingContext2D,
  w: number,
  h: number,
  pixel: (u: number, v: number, out: Rgba) => void
): void {
  const img = g.createImageData?.(w, h) as ImageData | undefined
  if (!img?.data?.length) return
  const d = img.data
  const out: Rgba = [0, 0, 0, 0]
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      pixel(x / w, y / h, out)
      const i = (y * w + x) * 4
      d[i] = out[0]
      d[i + 1] = out[1]
      d[i + 2] = out[2]
      d[i + 3] = out[3]
    }
  }
  g.putImageData(img, 0, 0)
}

/** Rampa de cores: `stops` = [posição, r, g, b] em ordem; escreve em `out`. */
export function ramp(stops: readonly number[], x: number, out: Rgba): void {
  if (x <= stops[0]) {
    out[0] = stops[1]
    out[1] = stops[2]
    out[2] = stops[3]
    return
  }
  for (let i = 4; i < stops.length; i += 4) {
    if (x <= stops[i]) {
      const k = (x - stops[i - 4]) / (stops[i] - stops[i - 4])
      out[0] = stops[i - 3] + (stops[i + 1] - stops[i - 3]) * k
      out[1] = stops[i - 2] + (stops[i + 2] - stops[i - 2]) * k
      out[2] = stops[i - 1] + (stops[i + 3] - stops[i - 1]) * k
      return
    }
  }
  const n = stops.length - 4
  out[0] = stops[n + 1]
  out[1] = stops[n + 2]
  out[2] = stops[n + 3]
}

export const clampByte = (x: number): number => (x < 0 ? 0 : x > 255 ? 255 : x)
export const step = (a: number, b: number, x: number): number => {
  const t = (x - a) / (b - a)
  return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t)
}
