import { describe, expect, it } from 'vitest'
import { bestGrid } from './stageGrid'

describe('bestGrid', () => {
  it('uma live: o maior 16:9 que cabe', () => {
    expect(bestGrid(1, 1600, 900, 12)).toEqual({ cols: 1, width: 1600, height: 900 })
    // Palco largo: a altura manda.
    expect(bestGrid(1, 2000, 900, 12)).toEqual({ cols: 1, width: 1600, height: 900 })
  })

  it('duas lives num palco largo ficam lado a lado, do mesmo tamanho', () => {
    const g = bestGrid(2, 1600, 700, 12)
    expect(g.cols).toBe(2)
    expect(g.width).toBe(794)
    expect(g.height).toBeCloseTo(794 * (9 / 16))
  })

  it('duas lives num palco alto ficam uma embaixo da outra', () => {
    expect(bestGrid(2, 600, 900, 12).cols).toBe(1)
  })

  it('três ou quatro lives num palco 16:9 viram 2 colunas', () => {
    expect(bestGrid(3, 1600, 900, 12).cols).toBe(2)
    expect(bestGrid(4, 1600, 900, 12).cols).toBe(2)
  })

  it('o quadro nunca passa do palco', () => {
    for (const n of [1, 2, 3, 5, 7]) {
      const g = bestGrid(n, 1000, 600, 12)
      const rows = Math.ceil(n / g.cols)
      expect(g.cols * g.width + (g.cols - 1) * 12).toBeLessThanOrEqual(1000 + 0.001)
      expect(rows * g.height + (rows - 1) * 12).toBeLessThanOrEqual(600 + 0.001)
    }
  })

  it('sem live ou sem medida, tamanho zero', () => {
    expect(bestGrid(0, 1000, 600, 12)).toEqual({ cols: 1, width: 0, height: 0 })
    expect(bestGrid(2, 0, 0, 12)).toEqual({ cols: 1, width: 0, height: 0 })
  })
})
