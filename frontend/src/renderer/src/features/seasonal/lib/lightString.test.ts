import { describe, expect, it } from 'vitest'
import { BULB_COLORS, SWAG, swagBulbs, wirePath } from './lightString'

describe('pisca-pisca', () => {
  it('cada barriga do fio tem uma lâmpada de cada cor, dentro do desenho', () => {
    const bulbs = swagBulbs()
    expect(bulbs.map((b) => b.color)).toEqual([...Array(BULB_COLORS).keys()])
    for (const b of bulbs) {
      expect(b.x).toBeGreaterThan(0)
      expect(b.x).toBeLessThan(SWAG.width)
      expect(b.y).toBeGreaterThan(0)
      // Sobra espaço embaixo para a lâmpada e o brilho dela.
      expect(b.y).toBeLessThan(SWAG.height - 12)
    }
  })

  it('as lâmpadas ficam da esquerda para a direita, igualmente espaçadas', () => {
    const xs = swagBulbs().map((b) => b.x)
    expect(xs).toEqual([...xs].sort((a, b) => a - b))
    const gaps = xs.slice(1).map((x, i) => x - xs[i])
    for (const gap of gaps) expect(gap).toBeCloseTo(SWAG.width / BULB_COLORS, 5)
    // A emenda entre duas barrigas tem o mesmo espaço.
    expect(xs[0] + (SWAG.width - xs[xs.length - 1])).toBeCloseTo(SWAG.width / BULB_COLORS, 5)
  })

  it('as lâmpadas acompanham a barriga: mais baixas no meio do fio', () => {
    const ys = swagBulbs().map((b) => b.y)
    expect(ys[1]).toBeGreaterThan(ys[0])
    expect(ys[0]).toBeCloseTo(ys[ys.length - 1], 5)
  })

  it('o fio vai de ponta a ponta do desenho, na mesma altura (as barrigas emendam)', () => {
    const m = /^M0,([\d.]+) Q([\d.]+),[\d.]+ ([\d.]+),([\d.]+)$/.exec(wirePath())
    expect(m).not.toBeNull()
    expect(Number(m![2])).toBe(SWAG.width / 2)
    expect(Number(m![3])).toBe(SWAG.width)
    expect(m![1]).toBe(m![4])
  })
})
