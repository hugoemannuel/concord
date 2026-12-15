import { describe, expect, it } from 'vitest'
import { bannerConfetti, bannerShadow, confettiLook, levelUpHeadline } from './levelUpBanner'
import { seasonalLevelUpEffects } from './natalLevelUp'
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

describe('confettiLook', () => {
  it('fora do Natal: o retângulo de sempre, na cor do papel', () => {
    const [piece] = bannerConfetti(levelUpEffects(65))
    const look = confettiLook(piece)
    expect(look.className).toBe('level-motion absolute left-1/2 top-1/2 rounded-[1px]')
    expect(look.style.background).toBe(piece.color)
    expect(look.style.width).toBe(9)
    expect(look.style.height).toBe(4)
  })

  it('no Natal: enfeites com a cor na variável do CSS', () => {
    const pieces = bannerConfetti(seasonalLevelUpEffects(65, 64, true))
    const looks = pieces.map(confettiLook)
    expect(looks[0].className).toBe('level-motion absolute left-1/2 top-1/2 natal-shape-flake')
    expect(new Set(looks.map((l) => l.className.split(' ').pop()))).toEqual(
      new Set(['natal-shape-flake', 'natal-shape-star', 'natal-shape-gift', 'natal-shape-bauble'])
    )
    for (const look of looks) {
      expect(look.style.background).toBeUndefined()
      expect(look.style.width).toBe(look.style.height)
      expect(String(look.style.animation)).toMatch(/^level-confetti 1\.9s/)
    }
  })

  it('no Natal, a mesma quantidade de papéis', () => {
    expect(bannerConfetti(seasonalLevelUpEffects(65, 64, true))).toHaveLength(levelUpEffects(65).confetti)
  })
})
