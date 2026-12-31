import { describe, expect, it } from 'vitest'
import { FULL_BOX, containSize, fitRatio, moveBox, pixelBox, resizeBox, type Box } from './cropBox'

const image = { width: 2000, height: 1000 }
const box: Box = { x: 0.2, y: 0.2, w: 0.4, h: 0.4 }
const ratioOf = (b: Box): number => (b.w * image.width) / (b.h * image.height)
const expectBox = (got: Box, want: Box): void => {
  for (const k of ['x', 'y', 'w', 'h'] as const) expect(got[k], k).toBeCloseTo(want[k], 6)
}

describe('fitRatio', () => {
  it('a maior caixa na proporção, centrada, em imagem deitada e em pé', () => {
    expectBox(fitRatio(FULL_BOX, 1, image), { x: 0.25, y: 0, w: 0.5, h: 1 })
    expectBox(fitRatio(FULL_BOX, 1, { width: 1000, height: 2000 }), { x: 0, y: 0.25, w: 1, h: 0.5 })
  })

  it('fica no centro do recorte atual sem sair da imagem', () => {
    expect(fitRatio({ x: 0.8, y: 0.1, w: 0.2, h: 0.2 }, 1, image).x).toBeCloseTo(0.5)
  })
})

describe('moveBox', () => {
  it('anda e para na borda', () => {
    expectBox(moveBox(box, 0.1, -0.1), { ...box, x: 0.3, y: 0.1 })
    expectBox(moveBox(box, 5, -5), { ...box, x: 0.6, y: 0 })
  })
})

describe('resizeBox', () => {
  it('livre: o lado oposto não se mexe', () => {
    expectBox(resizeBox(box, { hx: 1, hy: 1 }, { x: 0.1, y: 0.2 }, null, image), { x: 0.2, y: 0.2, w: 0.5, h: 0.6 })
    expectBox(resizeBox(box, { hx: -1, hy: 0 }, { x: 0.1, y: 0.9 }, null, image), { x: 0.3, y: 0.2, w: 0.3, h: 0.4 })
  })

  it('livre: para na borda da imagem e no tamanho mínimo', () => {
    expectBox(resizeBox(box, { hx: -1, hy: -1 }, { x: -9, y: -9 }, null, image), { x: 0, y: 0, w: 0.6, h: 0.6 })
    const min = resizeBox(box, { hx: 1, hy: -1 }, { x: -9, y: 9 }, null, image)
    expectBox(min, { x: 0.2, y: 0.55, w: 0.05, h: 0.05 })
  })

  it.each([
    [{ hx: 1, hy: 1 }],
    [{ hx: -1, hy: 1 }],
    [{ hx: 1, hy: -1 }],
    [{ hx: -1, hy: -1 }]
  ] as const)('travado em 16:9 pelo canto %o: mantém a proporção e não sai da imagem', (handle) => {
    const start = fitRatio({ x: 0.3, y: 0.3, w: 0.2, h: 0.2 }, 16 / 9, image)
    for (const far of [-3, -0.2, 0.05, 3]) {
      const got = resizeBox(start, handle, { x: far, y: far / 2 }, 16 / 9, image)
      expect(ratioOf(got)).toBeCloseTo(16 / 9, 4)
      expect(got.x).toBeGreaterThanOrEqual(-1e-9)
      expect(got.y).toBeGreaterThanOrEqual(-1e-9)
      expect(got.x + got.w).toBeLessThanOrEqual(1 + 1e-9)
      expect(got.y + got.h).toBeLessThanOrEqual(1 + 1e-9)
      expect(got.w).toBeGreaterThan(0.01)
    }
  })
})

describe('pixelBox', () => {
  it('pixels inteiros, dentro da imagem e nunca vazio', () => {
    expect(pixelBox(box, image)).toEqual({ x: 400, y: 200, w: 800, h: 400 })
    expect(pixelBox({ x: 0.99, y: 0.99, w: 0.001, h: 0.001 }, { width: 3, height: 3 })).toEqual({ x: 2, y: 2, w: 1, h: 1 })
  })
})

describe('containSize', () => {
  it('cabe no espaço e aumenta a imagem pequena', () => {
    expect(containSize(image, { width: 300, height: 300 })).toEqual({ width: 300, height: 150 })
    expect(containSize({ width: 10, height: 20 }, { width: 300, height: 300 })).toEqual({ width: 150, height: 300 })
  })
})
