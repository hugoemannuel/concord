import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({ broken: false }))
type Rep = { scaleFactor: number; width?: number; buffer: Buffer }
vi.mock('fs', () => ({
  readFileSync: (path: string) => {
    if (h.broken) throw new Error('sem arquivo')
    return Buffer.from(path)
  }
}))
vi.mock('electron', () => ({
  nativeImage: {
    createEmpty: () => {
      const reps: Rep[] = []
      return { reps, addRepresentation: (r: Rep) => reps.push(r), isEmpty: () => reps.length === 0 }
    },
    createFromPath: (path: string) => ({ path }),
    // Um PNG de mentira: 32 ou 64 px, tudo azul opaco (BGRA).
    createFromBuffer: (png: Buffer) => {
      const size = png.toString().includes('2x') ? 64 : 32
      const pixels = Buffer.alloc(size * size * 4)
      for (let i = 0; i < pixels.length; i += 4) pixels.set([255, 0, 0, 255], i)
      return { getSize: () => ({ width: size, height: size }), toBitmap: () => pixels }
    }
  }
}))
import { stampBadge, trayImage } from './trayImage'

const ICONS = { window: 'icon.png', small: 'tray.png', large: 'tray-2x.png' }
const reps = (image: unknown): Rep[] => (image as { reps: Rep[] }).reps
const pixel = (r: { width?: number; buffer: Buffer }, x: number, y: number): number[] => {
  const i = (y * r.width! + x) * 4
  return [...r.buffer.subarray(i, i + 4)]
}

describe('ícone da bandeja', () => {
  beforeEach(() => {
    h.broken = false
  })

  it('sem não lidas: os PNGs prontos no Linux, o ícone inteiro no Windows', () => {
    expect(reps(trayImage(ICONS, 0, 'linux')).map((r) => r.buffer.toString())).toEqual(['tray.png', 'tray-2x.png'])
    expect(trayImage(ICONS, 0, 'win32')).toEqual({ path: 'icon.png' })
  })

  it('com não lidas: o selo vermelho em cima, no canto de baixo, nas duas escalas', () => {
    for (const platform of ['linux', 'win32'] as const) {
      const [one, two] = reps(trayImage(ICONS, 3, platform))
      expect([one.scaleFactor, one.width, two.scaleFactor, two.width]).toEqual([1, 32, 2, 64])
      for (const r of [one, two]) {
        const size = r.width!
        expect(pixel(r, 2, 2)).toEqual([255, 0, 0, 255]) // o ícone continua ali
        expect(pixel(r, Math.floor(size * 0.65), size - 2)).toEqual([0x45, 0x42, 0xf2, 255]) // vermelho do selo
      }
    }
  })

  it('o número aparece inteiro mesmo reduzido à metade (Windows a 100%)', () => {
    const [one] = reps(trayImage(ICONS, 3, 'win32'))
    // Cada ponto da fonte é um bloco de 2×2 alinhado: reduzir para 16 px não o borra.
    const white: string[] = []
    for (let y = 0; y < 32; y += 2) {
      for (let x = 0; x < 32; x += 2) {
        const block = [pixel(one, x, y), pixel(one, x + 1, y), pixel(one, x, y + 1), pixel(one, x + 1, y + 1)]
        const lit = block.filter((p) => p.join() === '255,255,255,255').length
        expect([0, 4]).toContain(lit)
        if (lit) white.push(`${x / 2},${y / 2}`)
      }
    }
    expect(white).toHaveLength(10) // o desenho do 3 na fonte 3×5
  })

  it('PNG que não abre: usa o ícone inteiro', () => {
    h.broken = true
    expect(trayImage(ICONS, 0, 'linux')).toEqual({ path: 'icon.png' })
    expect(trayImage(ICONS, 3, 'win32')).toEqual({ path: 'icon.png' })
  })

  it('a borda do selo mistura com o ícone e não mexe no original', () => {
    const base = Buffer.alloc(2 * 2 * 4, 200)
    const half = Buffer.from([0, 0, 0, 128])
    const out = stampBadge(base, 2, half, 1)
    expect([...out.subarray(0, 4)]).toEqual([200, 200, 200, 200])
    expect(out[12]).toBeGreaterThan(95)
    expect(out[12]).toBeLessThan(105)
    expect(base.every((b) => b === 200)).toBe(true)
  })
})
