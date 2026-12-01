import { describe, expect, it } from 'vitest'
import { edgePoints, heatAt, spreadPoints } from './voidNumber'
import { QUASAR_MS, VOID_TITLE_MS } from './voidTimeline'

/** Máscara RGBA `w`×`h` com um quadrado opaco de (x0, y0) a (x1, y1), inclusive. */
function square(
  w: number,
  h: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): Uint8ClampedArray {
  const data = new Uint8ClampedArray(w * h * 4)
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) data[(y * w + x) * 4 + 3] = 255
  return data
}

describe('contorno do 80 de obsidiana (onde a matéria pousa)', () => {
  it('acha só a borda da máscara, nunca o miolo nem o fundo', () => {
    const pts = edgePoints(square(10, 10, 2, 2, 7, 7), 10, 10, 1)
    // Borda de um quadrado 6×6: 20 pontos.
    expect(pts.length / 2).toBe(20)
    for (let i = 0; i < pts.length; i += 2) {
      const [x, y] = [pts[i], pts[i + 1]]
      expect(x === 2 || x === 7 || y === 2 || y === 7).toBe(true)
    }
    expect(edgePoints(new Uint8ClampedArray(400), 10, 10, 1)).toEqual([])
  })

  it('a máscara colada na borda da imagem também conta como contorno', () => {
    const pts = edgePoints(square(4, 4, 0, 0, 3, 3), 4, 4, 1)
    expect(pts.length / 2).toBe(12)
  })

  it('espalha os pontos pedidos na escala e no lugar da peça', () => {
    const out = spreadPoints([0, 0, 30, 60], 3, 1.5, -10, -20)
    expect(Array.from(out)).toEqual([-10, -20, 10, 20, -10, -20])
    expect(spreadPoints([], 5, 1, 0, 0).length).toBe(0)
  })

  it('a borda nasce branca de quente, esfria e reacende no quasar', () => {
    expect(heatAt(VOID_TITLE_MS)).toBeCloseTo(1.6, 5)
    expect(heatAt(QUASAR_MS - 20)).toBeLessThan(1)
    expect(heatAt(QUASAR_MS + 100)).toBeGreaterThan(heatAt(QUASAR_MS - 20))
  })
})
