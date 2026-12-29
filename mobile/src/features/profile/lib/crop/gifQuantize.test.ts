import { buildPalette, createIndexer, sampleColors, type Color } from './gifQuantize'

/** Um degradê de cinza com um só canal variando mais que os outros. */
const gradient = (count: number): Uint8Array => Uint8Array.from(Array.from({ length: count }, (_, i) => [i % 256, (i >> 8) * 16, 40, 255]).flat())

describe('paleta do GIF recortado', () => {
  it('com cores demais, junta as parecidas em até 255 sem se afastar do original', () => {
    const pixels = gradient(1024)
    const samples = new Map<number, Color>()
    sampleColors(samples, pixels, 5000)
    expect(samples.size).toBe(1024)
    const palette = buildPalette(samples)
    expect(palette).toHaveLength(255)
    const indexes = createIndexer(palette)(pixels)
    let worst = 0
    indexes.forEach((index, p) => {
      const color = palette[index - 1]
      worst = Math.max(worst, Math.abs(color[0] - pixels[p * 4]), Math.abs(color[1] - pixels[p * 4 + 1]))
    })
    expect(worst).toBeLessThanOrEqual(16)
  })

  it('poucas cores ficam exatas e o transparente continua transparente', () => {
    const pixels = Uint8Array.from([255, 0, 0, 255, 0, 0, 255, 255, 0, 0, 0, 0])
    const samples = new Map<number, Color>()
    sampleColors(samples, pixels, 100)
    const palette = buildPalette(samples)
    expect(palette).toEqual([[255, 0, 0], [0, 0, 255]])
    expect([...createIndexer(palette)(pixels)]).toEqual([1, 2, 0])
  })
})
