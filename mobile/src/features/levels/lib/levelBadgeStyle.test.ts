import { badgeBackground, levelBadgeStyle } from './levelBadgeStyle'
import { levelTier } from './levels'

describe('levelBadgeStyle', () => {
  it('nível comum: degradê da faixa, texto escuro e "Nv" apagado', () => {
    const tier = levelTier(12)
    expect(levelBadgeStyle(12)).toEqual({ variant: 'faixa', colors: [tier.color, tier.accent], text: '#0b0b0f', dimLabel: true })
    expect(levelTier(5).name).toBe('Bronze')
    expect(levelTier(95).name).toBe('Celestial')
  })

  it('13, 14, 22 e 24 não têm selo próprio: seguem a faixa', () => {
    for (const level of [13, 14, 22, 24]) {
      const tier = levelTier(level)
      expect(levelBadgeStyle(level)).toEqual({ variant: 'faixa', colors: [tier.color, tier.accent], text: '#0b0b0f', dimLabel: true })
    }
  })

  it('do 100 em diante é o lendário', () => {
    expect(levelBadgeStyle(100).variant).toBe('lendario')
    expect(levelBadgeStyle(250).variant).toBe('lendario')
    expect(levelTier(100).name).toBe('Lendário')
  })

  it('o fundo é o degradê na diagonal', () => {
    expect(badgeBackground({ colors: ['#111111', '#222222'] })).toBe('linear-gradient(135deg, #111111, #222222)')
  })
})
