import { describe, expect, it } from 'vitest'
import { MUITO, ONTEM, POUCO } from './fakeStories'
import { shareRank, shareStats } from './shareStats'

describe('shareStats', () => {
  it('os seis números mais fortes, na ordem', () => {
    expect(shareStats(MUITO)).toEqual([
      { value: '1.284', label: 'mensagens' },
      { value: '212h', label: 'em call' },
      { value: '63', label: 'pessoas na call' },
      { value: '38h', label: 'ao vivo' },
      { value: '413', label: 'reações' },
      { value: '66', label: 'dias de casa' }
    ])
  })

  it('completa com o que a pessoa tem, sem número zerado', () => {
    expect(shareStats(POUCO).map((s) => `${s.value} ${s.label}`)).toEqual([
      '17 mensagens', '47min em call', '3 pessoas na call', '4 reações', '29 dias de casa', '1 amizade nova'
    ])
  })

  it('quem entrou ontem tem dias e nível', () => {
    expect(shareStats(ONTEM)).toEqual([
      { value: '2', label: 'dias de casa' },
      { value: '1', label: 'nível' }
    ])
  })

  // O cartão vai para fora da Salinha: nada de outra pessoa nem de servidor.
  it('não leva nome de outra pessoa, de canal nem de servidor', () => {
    const text = JSON.stringify([shareStats(MUITO), shareRank(MUITO)])
    for (const name of ['Caio', 'Casa da Bia', 'papo-furado']) expect(text).not.toContain(name)
  })
})

describe('shareRank', () => {
  it('a melhor posição, ou nada', () => {
    expect(shareRank(MUITO)).toBe('Top 3% em call')
    expect(shareRank(POUCO)).toBeNull()
  })
})
