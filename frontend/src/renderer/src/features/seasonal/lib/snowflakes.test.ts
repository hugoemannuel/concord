import { describe, expect, it } from 'vitest'
import { snowStrips } from './snowflakes'

describe('flocos de neve', () => {
  it('poucas faixas com vários flocos, sempre os mesmos (o desenho não muda a cada render)', () => {
    const strips = snowStrips(6, 6)
    expect(strips).toHaveLength(6)
    expect(strips.every((s) => s.flakes.length === 6)).toBe(true)
    expect(snowStrips(6, 6)).toEqual(strips)
  })

  it('cada faixa cai no seu ritmo, já no meio da queda', () => {
    const strips = snowStrips(6, 6)
    expect(new Set(strips.map((s) => s.duration)).size).toBe(6)
    for (const s of strips) {
      expect(s.duration).toBeGreaterThanOrEqual(9)
      expect(s.duration).toBeLessThanOrEqual(20)
      expect(s.delay).toBeGreaterThanOrEqual(0)
      expect(s.delay).toBeLessThanOrEqual(s.duration)
      expect(Math.abs(s.drift)).toBeLessThanOrEqual(40)
    }
  })

  it('cada floco fica dentro da janela e é pequeno e translúcido', () => {
    for (const f of snowStrips(6, 6).flatMap((s) => s.flakes)) {
      for (const at of [f.left, f.top]) {
        expect(at).toBeGreaterThanOrEqual(0)
        expect(at).toBeLessThanOrEqual(100)
      }
      expect(f.size).toBeGreaterThanOrEqual(2)
      expect(f.size).toBeLessThanOrEqual(5)
      expect(f.opacity).toBeGreaterThanOrEqual(0.35)
      expect(f.opacity).toBeLessThanOrEqual(0.8)
    }
  })

  it('cada faixa espalha os flocos pela largura toda', () => {
    for (const { flakes } of snowStrips(6, 6)) {
      const lefts = flakes.map((f) => f.left)
      expect(Math.min(...lefts)).toBeLessThan(17)
      expect(Math.max(...lefts)).toBeGreaterThan(83)
    }
  })

  it('zero ou negativo: nenhuma faixa', () => {
    expect(snowStrips(0, 6)).toEqual([])
    expect(snowStrips(-3, 6)).toEqual([])
  })
})
