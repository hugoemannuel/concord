import { describe, expect, it } from 'vitest'
import { BULB_COLORS, lightBulbs, SWAG, wirePath } from './lightString'

describe('pisca-pisca', () => {
  it('cada barriga do fio tem as mesmas lâmpadas, dentro do desenho', () => {
    const bulbs = lightBulbs(3)
    expect(bulbs).toHaveLength(3 * SWAG.bulbs)
    for (const b of bulbs) {
      expect(b.x).toBeGreaterThan(0)
      expect(b.x).toBeLessThan(SWAG.width)
      expect(b.y).toBeGreaterThan(0)
      expect(b.y).toBeLessThan(SWAG.height)
    }
  })

  it('as lâmpadas acompanham a barriga: mais baixas no meio do fio', () => {
    const [first, second] = lightBulbs(1)
    expect(second.y).toBeGreaterThan(first.y)
    const ys = lightBulbs(1).map((b) => b.y)
    expect(ys[0]).toBeCloseTo(ys[ys.length - 1], 5)
  })

  it('as cores se revezam sem reiniciar a cada barriga', () => {
    const colors = lightBulbs(2).map((b) => b.color)
    expect(colors.slice(0, BULB_COLORS + 1)).toEqual([...Array(BULB_COLORS).keys(), 0])
    expect(colors[SWAG.bulbs]).toBe(SWAG.bulbs % BULB_COLORS)
  })

  it('vizinhas não piscam juntas', () => {
    const bulbs = lightBulbs(1)
    expect(bulbs[0].delay).not.toBe(bulbs[1].delay)
  })

  it('o fio vai de ponta a ponta do desenho', () => {
    expect(wirePath()).toMatch(new RegExp(`^M0,\\d+(\\.\\d+)? Q${SWAG.width / 2},\\d+(\\.\\d+)? ${SWAG.width},`))
  })
})
