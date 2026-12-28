import { describe, expect, it } from 'vitest'
import { enoughFor, trendArrow, trendOf, trendText } from './compare'

describe('comparação com o período anterior', () => {
  it('no tempo e nas falhas, menos é melhor', () => {
    expect(trendOf(100, 200, 'tempo')).toBe('melhor')
    expect(trendOf(300, 200, 'tempo')).toBe('pior')
    expect(trendOf(2, 0.5, 'fatia')).toBe('pior')
    expect(trendOf(0, 0.5, 'fatia')).toBe('melhor')
  })

  it('mais pedidos não é bom nem ruim', () => {
    expect(trendOf(300, 200, 'volume')).toBe('subiu')
    expect(trendOf(100, 200, 'volume')).toBe('caiu')
  })

  it('diferença pequena é igual, não um alarme', () => {
    expect(trendOf(105, 100, 'tempo')).toBe('igual')
    expect(trendOf(2.5, 1, 'tempo')).toBe('igual')
    expect(trendOf(0.05, 0, 'fatia')).toBe('igual')
  })

  it('sem base, diz que não dá para comparar', () => {
    expect(trendOf(100, null, 'tempo')).toBe('sem-base')
    expect(trendText('sem-base', '')).toBe('sem dados de antes para comparar')
    expect(trendText('pior', '120 ms')).toBe('piorou, antes 120 ms')
    expect(trendArrow(100, null, 'sem-base')).toBeNull()
    expect(trendArrow(100, 101, 'igual')).toBeNull()
    expect(trendArrow(300, 200, 'pior')).toBe('sobe')
    expect(trendArrow(100, 200, 'melhor')).toBe('desce')
  })

  it('percentil só com amostra', () => {
    expect(enoughFor('p99', 99)).toBe(false)
    expect(enoughFor('p95', 20)).toBe(true)
  })
})
