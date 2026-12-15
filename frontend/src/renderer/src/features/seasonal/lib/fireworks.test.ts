import { describe, expect, it } from 'vitest'
import { burstParticles, BURST_COLORS, BURST_MS } from './fireworks'

describe('fogos do presente', () => {
  it('é o mesmo estouro para a mesma semente (não muda a cada render)', () => {
    expect(burstParticles(7)).toEqual(burstParticles(7))
    expect(burstParticles(7)).not.toEqual(burstParticles(8))
  })

  it('as faíscas saem para todos os lados, em duas ondas, com as cores do Natal', () => {
    const sparks = burstParticles(3)
    expect(sparks.length).toBeGreaterThanOrEqual(24)
    expect(sparks.length).toBeLessThanOrEqual(40)
    const quadrants = new Set(sparks.map((s) => Math.floor((((s.angle % 360) + 360) % 360) / 90)))
    expect(quadrants.size).toBe(4)
    expect(new Set(sparks.map((s) => s.color)).size).toBe(BURST_COLORS)
    expect(sparks.some((s) => s.delay === 0)).toBe(true)
    expect(sparks.some((s) => s.delay > 0)).toBe(true)
    for (const s of sparks) {
      expect(s.distance).toBeGreaterThanOrEqual(30)
      expect(s.distance).toBeLessThanOrEqual(130)
      expect(s.size).toBeGreaterThanOrEqual(3)
      expect(s.size).toBeLessThanOrEqual(7)
      expect(s.color).toBeGreaterThanOrEqual(0)
      expect(s.color).toBeLessThan(BURST_COLORS)
      // Tudo acaba dentro da duração do estouro.
      expect(s.delay + s.life).toBeLessThanOrEqual(BURST_MS)
    }
  })
})
