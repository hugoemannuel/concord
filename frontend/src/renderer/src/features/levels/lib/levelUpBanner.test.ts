import { describe, expect, it } from 'vitest'
import { bannerConfetti, bannerShadow, levelUpHeadline } from './levelUpBanner'
import { levelUpEffects } from './levels'

const marco = { level: 50 } as NonNullable<Parameters<typeof levelUpHeadline>[1]>

describe('levelUpHeadline', () => {
  it('a sua subida, com e sem marco', () => {
    expect(levelUpHeadline({ level: 3, own: true }, null)).toBe('Você subiu de nível!')
    expect(levelUpHeadline({ level: 50, own: true }, marco)).toBe('Marco 50 alcançado!')
  })

  it('a de outra pessoa, com o nome ou "Essa pessoa"', () => {
    expect(levelUpHeadline({ level: 7, own: false, name: 'Ana' }, null)).toBe('Ana está no nível 7')
    expect(levelUpHeadline({ level: 50, own: false }, marco)).toBe('Essa pessoa chegou ao marco 50')
  })
})

describe('bannerShadow', () => {
  it('cresce com o brilho e usa a cor da faixa', () => {
    const tier = levelUpEffects(10).tier
    expect(bannerShadow({ glow: 0, tier })).toBe(`0 0 18px ${tier.color}40`)
    expect(bannerShadow({ glow: 1, tier })).toBe(`0 0 60px ${tier.color}c0`)
    expect(bannerShadow({ glow: 2, tier })).toMatch(/c0$/)
  })
})

describe('bannerConfetti', () => {
  it('um papel por fx.confetti, nas cores do nível, saindo para cima', () => {
    const fx = levelUpEffects(65)
    const pieces = bannerConfetti(fx)
    expect(pieces).toHaveLength(fx.confetti)
    for (const p of pieces) {
      expect(fx.colors).toContain(p.color)
      expect(p.dy).toBeLessThan(0)
      expect(p.delay).toBeGreaterThanOrEqual(250)
    }
  })

  it('vai mais longe nos níveis altos', () => {
    const reach = (level: number): number =>
      Math.max(...bannerConfetti(levelUpEffects(level)).map((p) => Math.abs(p.dx)))
    expect(reach(95)).toBeGreaterThan(reach(5))
  })

  it('um papel só não divide por zero', () => {
    const [only] = bannerConfetti({ ...levelUpEffects(5), confetti: 1 })
    expect(Number.isFinite(only.dx)).toBe(true)
  })
})
