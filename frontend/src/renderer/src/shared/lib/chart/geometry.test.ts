import { describe, expect, it } from 'vitest'
import { chartPath, nearestIndex, niceMax } from './geometry'

describe('gráfico', () => {
  it('teto redondo acima do maior valor', () => {
    expect(niceMax([0, 3.2, 7.9])).toBe(10)
    expect(niceMax([0, 0])).toBe(1)
    expect(niceMax([null, 42])).toBe(50)
    expect(niceMax([130])).toBe(150)
  })
  it('linha com lacunas onde não há valor', () => {
    expect(chartPath([0, 5, 10], 100, 50, 10)).toBe('M0,50L50,25L100,0')
    expect(chartPath([1, null, 1], 100, 50, 2)).toBe('M0,25h0M100,25h0')
    expect(chartPath([5], 100, 50, 10)).toBe('M0,25h0')
    expect(chartPath([], 100, 50, 10)).toBe('')
  })
  it('ponto sozinho entre lacunas vira um pingo visível (h0 com ponta redonda)', () => {
    expect(chartPath([null, null, 1], 100, 50, 2)).toBe('M100,25h0')
    expect(chartPath([1, 1, null, 1], 90, 50, 2)).toBe('M0,25L30,25M90,25h0')
  })
  it('ponto mais perto do ponteiro', () => {
    expect(nearestIndex(0, 100, 5)).toBe(0)
    expect(nearestIndex(60, 100, 5)).toBe(2)
    expect(nearestIndex(100, 100, 5)).toBe(4)
    expect(nearestIndex(-5, 100, 5)).toBe(0)
    expect(nearestIndex(10, 100, 0)).toBe(-1)
  })
})
