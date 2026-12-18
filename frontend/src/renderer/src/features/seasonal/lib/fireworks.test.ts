import { describe, expect, it } from 'vitest'
import { burstLife, burstParticles, BURST_COLORS } from './fireworks'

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
      expect(s.delay + s.life).toBeLessThanOrEqual(burstLife('comum'))
    }
  })
})

describe('fogos dos presentes raros', () => {
  it('quanto mais raro, mais faíscas, mais longe e por mais tempo', () => {
    const reach = (kind: 'comum' | 'raro' | 'dourado'): number => Math.max(...burstParticles(5, kind).map((s) => s.distance))
    expect(burstParticles(5, 'raro').length).toBeGreaterThan(burstParticles(5, 'comum').length)
    expect(burstParticles(5, 'dourado').length).toBeGreaterThan(burstParticles(5, 'raro').length)
    expect(reach('raro')).toBeGreaterThan(reach('comum'))
    expect(reach('dourado')).toBeGreaterThan(reach('raro'))
    expect(burstLife('raro')).toBeGreaterThan(burstLife('comum'))
    expect(burstLife('dourado')).toBeGreaterThan(burstLife('raro'))
  })

  it('tudo acaba dentro da duração do estouro, e não passa de uma centena de faíscas', () => {
    for (const kind of ['raro', 'dourado'] as const) {
      const sparks = burstParticles(9, kind)
      expect(sparks.length).toBeLessThanOrEqual(110)
      for (const s of sparks) expect(s.delay + s.life).toBeLessThanOrEqual(burstLife(kind))
    }
  })

  it('o dourado estoura em ouro e branco', () => {
    expect(new Set(burstParticles(4, 'dourado').map((s) => s.color))).toEqual(new Set([1, 4]))
  })
})
