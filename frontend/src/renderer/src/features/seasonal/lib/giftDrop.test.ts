import { describe, expect, it } from 'vitest'
import { GIFT_ARTS, giftDelay, giftWave, MAX_GIFTS } from './giftDrop'

const MIN = 60_000
const lcg = (seed: number) => () => {
  seed = (seed * 1103515245 + 12345) % 2147483648
  return seed / 2147483648
}

describe('presentes que caem', () => {
  it('a primeira leva vem em 1 a 2 minutos; as seguintes, de 2 a 5 minutos', () => {
    expect(giftDelay(true, () => 0)).toBe(1 * MIN)
    expect(giftDelay(true, () => 0.999)).toBeLessThanOrEqual(2 * MIN)
    expect(giftDelay(false, () => 0)).toBe(2 * MIN)
    expect(giftDelay(false, () => 0.999)).toBeLessThanOrEqual(5 * MIN)
  })

  it('cada leva tem de 1 a 3 presentes, pequenos, dentro da janela e com ids únicos', () => {
    const sizes = new Set<number>()
    for (let s = 1; s <= 60; s++) {
      const wave = giftWave(lcg(s), s * 10)
      sizes.add(wave.length)
      expect(wave.length).toBeGreaterThanOrEqual(1)
      expect(wave.length).toBeLessThanOrEqual(MAX_GIFTS)
      expect(new Set(wave.map((g) => g.id)).size).toBe(wave.length)
      for (const g of wave) {
        expect(g.left).toBeGreaterThanOrEqual(5)
        expect(g.left).toBeLessThanOrEqual(92)
        expect(g.size).toBeGreaterThanOrEqual(40)
        expect(g.size).toBeLessThanOrEqual(54)
        expect(g.duration).toBeGreaterThanOrEqual(9)
        expect(g.duration).toBeLessThanOrEqual(14)
        expect(g.delay).toBeGreaterThanOrEqual(0)
        expect(g.delay).toBeLessThanOrEqual(3)
        expect(g.art).toBeGreaterThanOrEqual(0)
        expect(g.art).toBeLessThan(GIFT_ARTS)
        expect(Math.abs(g.sway)).toBeLessThanOrEqual(40)
        expect(Math.abs(g.spin)).toBeLessThanOrEqual(25)
      }
    }
    expect([...sizes].sort()).toEqual([1, 2, 3])
  })

  it('os presentes de uma leva não caem um em cima do outro', () => {
    for (let s = 1; s <= 40; s++) {
      const lefts = giftWave(lcg(s), 0).map((g) => g.left).sort((a, b) => a - b)
      for (let i = 1; i < lefts.length; i++) expect(lefts[i] - lefts[i - 1]).toBeGreaterThanOrEqual(12)
    }
  })
})
