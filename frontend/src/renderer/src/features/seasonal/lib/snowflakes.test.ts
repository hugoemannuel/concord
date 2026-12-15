import { describe, expect, it } from 'vitest'
import { snowflakes } from './snowflakes'

describe('flocos de neve', () => {
  it('devolve a quantidade pedida, sempre os mesmos (o desenho não muda a cada render)', () => {
    const flakes = snowflakes(24)
    expect(flakes).toHaveLength(24)
    expect(snowflakes(24)).toEqual(flakes)
  })

  it('cada floco fica dentro da janela e é pequeno e translúcido', () => {
    for (const f of snowflakes(40)) {
      expect(f.left).toBeGreaterThanOrEqual(0)
      expect(f.left).toBeLessThanOrEqual(100)
      expect(f.size).toBeGreaterThanOrEqual(2)
      expect(f.size).toBeLessThanOrEqual(5)
      expect(f.opacity).toBeGreaterThanOrEqual(0.35)
      expect(f.opacity).toBeLessThanOrEqual(0.8)
      expect(f.duration).toBeGreaterThanOrEqual(9)
      expect(f.duration).toBeLessThanOrEqual(20)
      expect(f.delay).toBeGreaterThanOrEqual(0)
      expect(f.delay).toBeLessThanOrEqual(f.duration)
      expect(Math.abs(f.drift)).toBeLessThanOrEqual(40)
    }
  })

  it('espalha os flocos pela largura toda', () => {
    const lefts = snowflakes(30).map((f) => f.left)
    expect(Math.min(...lefts)).toBeLessThan(10)
    expect(Math.max(...lefts)).toBeGreaterThan(90)
    expect(new Set(lefts).size).toBeGreaterThan(25)
  })

  it('zero ou negativo: nenhum floco', () => {
    expect(snowflakes(0)).toEqual([])
    expect(snowflakes(-3)).toEqual([])
  })
})
