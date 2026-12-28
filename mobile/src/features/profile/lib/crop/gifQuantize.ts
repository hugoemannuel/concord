// Paleta do GIF recortado: mediana de corte sobre amostras de todos os quadros, uma paleta só para a animação
// inteira (evita cintilar entre quadros). Os laços por pixel usam vetores tipados: o motor do app não tem JIT.

export type Color = [number, number, number]

const MAX_COLORS = 255
/** Abaixo disso o pixel é transparente (o GIF só tem transparência total). */
const OPAQUE = 128
const CACHE_SIZE = 1 << 15

/** Guarda as cores de até `max` pixels opacos do quadro. */
export function sampleColors(into: Map<number, Color>, data: Uint8Array, max: number): void {
  const step = Math.max(1, Math.floor(data.length / 4 / max)) * 4
  for (let i = 0; i < data.length; i += step) {
    if (data[i + 3] < OPAQUE) continue
    const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2]
    if (!into.has(key)) into.set(key, [data[i], data[i + 1], data[i + 2]])
  }
}

function range(box: Color[], channel: number): number {
  let min = 255
  let max = 0
  for (const color of box) {
    if (color[channel] < min) min = color[channel]
    if (color[channel] > max) max = color[channel]
  }
  return max - min
}

function split(box: Color[]): [Color[], Color[]] {
  const spread = [range(box, 0), range(box, 1), range(box, 2)]
  const channel = spread.indexOf(Math.max(...spread))
  const sorted = [...box].sort((a, b) => a[channel] - b[channel])
  const mid = sorted.length >> 1
  return [sorted.slice(0, mid), sorted.slice(mid)]
}

function average(box: Color[]): Color {
  const sum = [0, 0, 0]
  for (const color of box) {
    sum[0] += color[0]
    sum[1] += color[1]
    sum[2] += color[2]
  }
  return [Math.round(sum[0] / box.length), Math.round(sum[1] / box.length), Math.round(sum[2] / box.length)]
}

/** Onde está a maior caixa (sem reordenar a lista a cada corte). */
function largest(boxes: Color[][]): number {
  let best = 0
  for (let i = 1; i < boxes.length; i++) if (boxes[i].length > boxes[best].length) best = i
  return best
}

/** Até 255 cores que representam as amostras. */
export function buildPalette(samples: Map<number, Color>): Color[] {
  const colors = [...samples.values()]
  if (colors.length <= MAX_COLORS) return colors
  const boxes: Color[][] = [colors]
  while (boxes.length < MAX_COLORS) {
    const at = largest(boxes)
    if (boxes[at].length < 2) break
    const [low, high] = split(boxes[at])
    boxes[at] = low
    boxes.push(high)
  }
  return boxes.map(average)
}

/** Cor mais próxima (distância no RGB); a paleta é o índice + 1. */
function nearest(palette: Color[], r: number, g: number, b: number): number {
  let best = 0
  let bestDist = Infinity
  for (let i = 0; i < palette.length; i++) {
    const color = palette[i]
    const [dr, dg, db] = [color[0] - r, color[1] - g, color[2] - b]
    const dist = dr * dr + dg * dg + db * db
    if (dist < bestDist) {
      best = i
      bestDist = dist
    }
  }
  return best + 1
}

/** Transforma os quadros em índices da paleta (transparente = 0); o que já foi procurado fica guardado. */
export function createIndexer(palette: Color[]): (data: Uint8Array) => Uint8Array {
  const cache = new Uint8Array(CACHE_SIZE)
  return (data) => {
    const out = new Uint8Array(data.length >> 2)
    for (let i = 0, p = 0; p < out.length; i += 4, p++) {
      if (data[i + 3] < OPAQUE) continue
      const key = ((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3)
      let index = cache[key]
      if (index === 0) {
        index = nearest(palette, data[i], data[i + 1], data[i + 2])
        cache[key] = index
      }
      out[p] = index
    }
    return out
  }
}
