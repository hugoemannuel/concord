import { describe, expect, it } from 'vitest'
import { levelTier } from './levels'
import { badgeShadow, levelBadgeStyle } from './levelBadgeStyle'

describe('levelBadgeStyle', () => {
  it('todo nível segue a faixa; do 100 em diante, o lendário', () => {
    for (const level of [1, 12, 13, 14, 15, 21, 22, 23, 24, 25, 34, 99]) {
      expect(levelBadgeStyle(level).variant, `nível ${level}`).toBe('faixa')
    }
    expect(levelBadgeStyle(100).variant).toBe('lendario')
    expect(levelBadgeStyle(250).variant).toBe('lendario')
  })

  it('13, 14, 22 e 24 não têm selo próprio: o mesmo degradê da faixa', () => {
    for (const level of [13, 14, 22, 24]) {
      const tier = levelTier(level)
      const look = levelBadgeStyle(level)
      expect(look.className, `nível ${level}`).toBe('')
      expect(look.style.backgroundImage).toBe(`linear-gradient(135deg, ${tier.color}, ${tier.accent})`)
    }
  })

  it('o selo comum continua igual: degradê da faixa e texto escuro', () => {
    const look = levelBadgeStyle(42)
    const tier = levelTier(42)
    expect(look.style.backgroundImage).toBe(
      `linear-gradient(135deg, ${tier.color}, ${tier.accent})`
    )
    expect(look.text).toBe('#0b0b0f')
    expect(look.glow).toBe(tier.color)
  })

  it('o lendário mantém o arco-íris animado', () => {
    expect(levelBadgeStyle(120).className).toContain('level-legendary')
  })

  it('nível fora do normal não quebra (0, negativo, NaN)', () => {
    expect(levelBadgeStyle(0).variant).toBe('faixa')
    expect(levelBadgeStyle(-3).variant).toBe('faixa')
    expect(levelBadgeStyle(Number.NaN).variant).toBe('faixa')
  })

  it('badgeShadow soma o brilho da subida', () => {
    expect(badgeShadow(levelBadgeStyle(42), false)).toBeUndefined()
    expect(badgeShadow(levelBadgeStyle(42), true)).toBe(`0 0 14px ${levelTier(42).color}`)
    // O lendário brilha sempre, igual subindo ou não.
    const legendary = levelBadgeStyle(120)
    expect(badgeShadow(legendary, true)).toBe(badgeShadow(legendary, false))
    expect(badgeShadow(legendary, false)).toContain('0 0 10px')
  })
})
