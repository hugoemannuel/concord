import { describe, expect, it } from 'vitest'
import { flybyDelay, flybyPass, goldenPass } from './flyby'

/** Um "aleatório" que devolve sempre a sequência dada. */
const seq = (values: number[]) => {
  let i = 0
  return () => values[i++ % values.length]
}
const MIN = 60_000

describe('trenó do Papai Noel', () => {
  it('a primeira passagem vem logo (para a pessoa ver); as seguintes, de 4 a 8 minutos', () => {
    expect(flybyDelay(true, () => 0)).toBe(25_000)
    expect(flybyDelay(true, () => 0.999)).toBeLessThanOrEqual(50_000)
    expect(flybyDelay(false, () => 0)).toBe(4 * MIN)
    expect(flybyDelay(false, () => 0.999)).toBeLessThanOrEqual(8 * MIN)
    expect(flybyDelay(false, () => 0.5)).toBe(6 * MIN)
  })

  it('cada passagem sorteia sentido, altura, inclinação, tamanho e duração dentro de faixas seguras', () => {
    for (let i = 0; i < 50; i++) {
      const r = seq([(i * 37) % 100 / 100, (i * 53) % 100 / 100, (i * 71) % 100 / 100, (i * 11) % 100 / 100, (i * 91) % 100 / 100])
      const pass = flybyPass(r)
      expect(typeof pass.fromLeft).toBe('boolean')
      // Só na metade de cima da janela: longe da caixa de mensagem.
      expect(pass.top).toBeGreaterThanOrEqual(6)
      expect(pass.top).toBeLessThanOrEqual(42)
      expect(Math.abs(pass.rise)).toBeLessThanOrEqual(10)
      expect(pass.scale).toBeGreaterThanOrEqual(0.8)
      expect(pass.scale).toBeLessThanOrEqual(1.1)
      expect(pass.duration).toBeGreaterThanOrEqual(9)
      expect(pass.duration).toBeLessThanOrEqual(14)
      expect(pass.golden).toBe(false)
    }
  })

  it('vai nos dois sentidos', () => {
    expect(flybyPass(seq([0.1, 0.5, 0.5, 0.5, 0.5])).fromLeft).toBe(true)
    expect(flybyPass(seq([0.9, 0.5, 0.5, 0.5, 0.5])).fromLeft).toBe(false)
  })
})

describe('Papai Noel dourado', () => {
  it('passa mais devagar, maior e bem no alto, para dar tempo de ver', () => {
    for (let i = 0; i < 30; i++) {
      const pass = goldenPass(seq([(i * 37) % 100 / 100, (i * 53) % 100 / 100, (i * 71) % 100 / 100]))
      expect(pass.golden).toBe(true)
      expect(pass.top).toBeGreaterThanOrEqual(10)
      expect(pass.top).toBeLessThanOrEqual(28)
      expect(Math.abs(pass.rise)).toBeLessThanOrEqual(4)
      expect(pass.scale).toBeGreaterThan(1.1)
      expect(pass.duration).toBeGreaterThanOrEqual(14)
      expect(pass.duration).toBeLessThanOrEqual(17)
    }
  })
})
