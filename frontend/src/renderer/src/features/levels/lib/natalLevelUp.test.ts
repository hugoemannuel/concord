import { describe, expect, it } from 'vitest'
import { levelUpEffects } from './levels'
import { burstSparks, sparkPiece } from './levelUpBurst'
import {
  NATAL_LEVEL_COLORS,
  natalConfettiPiece,
  natalOrbitColor,
  natalSparkPiece,
  seasonalLevelUpEffects
} from './natalLevelUp'

describe('seasonalLevelUpEffects', () => {
  it('fora do tema de Natal, os efeitos de sempre', () => {
    for (const level of [7, 15, 45, 99]) {
      expect(seasonalLevelUpEffects(level, level - 1, false)).toEqual({
        ...levelUpEffects(level),
        seasonal: null
      })
    }
  })

  it('no Natal, a subida comum ganha as cores natalinas', () => {
    const fx = seasonalLevelUpEffects(15, 14, true)
    expect(fx.seasonal).toBe('natal')
    expect(fx.colors).toEqual(NATAL_LEVEL_COLORS)
  })

  it('no Natal, som, duração e quantidades não mudam', () => {
    for (const level of [7, 15, 45, 99]) {
      // Tudo igual ao de sempre, menos as cores e a marca da temporada.
      const base = levelUpEffects(level)
      const natal = seasonalLevelUpEffects(level, level - 1, true)
      expect({ ...natal, colors: base.colors, seasonal: null }).toEqual({ ...base, seasonal: null })
    }
  })

  it('marcos ficam como estão, mesmo no Natal', () => {
    for (const level of [10, 20, 50, 100, 200]) {
      expect(seasonalLevelUpEffects(level, level - 1, true).seasonal).toBeNull()
    }
    // Pulou um marco (do 8 para o 12): é marco.
    expect(seasonalLevelUpEffects(12, 8, true).seasonal).toBeNull()
  })

  it('níveis com cena própria (13, 14, 22, 24) ficam como estão', () => {
    for (const level of [13, 14, 22, 24]) {
      const fx = seasonalLevelUpEffects(level, level - 1, true)
      expect(fx.seasonal).toBeNull()
      expect(fx.colors).toEqual(levelUpEffects(level).colors)
    }
  })
})

describe('natalConfettiPiece', () => {
  it('mistura flocos, estrelas, presentes e bolinhas', () => {
    const shapes = new Set(Array.from({ length: 8 }, (_, i) => natalConfettiPiece(i).shape))
    expect(shapes).toEqual(
      new Set(['natal-shape-flake', 'natal-shape-star', 'natal-shape-gift', 'natal-shape-bauble'])
    )
  })

  it('só cores natalinas; floco é branco, estrela é dourada', () => {
    for (let i = 0; i < 24; i++) {
      const piece = natalConfettiPiece(i)
      expect(NATAL_LEVEL_COLORS).toContain(piece.color)
      if (piece.shape === 'natal-shape-flake') expect(piece.color).toBe('#ffffff')
      if (piece.shape === 'natal-shape-star') expect(piece.color).toBe(NATAL_LEVEL_COLORS[2])
      expect(piece.size).toBeGreaterThan(0)
    }
  })

  it('presentes e bolinhas alternam de cor', () => {
    const gifts = [2, 6, 10].map((i) => natalConfettiPiece(i).color)
    expect(new Set(gifts).size).toBeGreaterThan(1)
  })
})

describe('natalSparkPiece', () => {
  const fx = seasonalLevelUpEffects(15, 14, true)
  const sparks = burstSparks(fx, 1)

  it('faíscas viram estrelas e flocos, com o mesmo movimento', () => {
    const shapes = sparks.map((s, i) => natalSparkPiece(s, i, 1).className)
    expect(new Set(shapes)).toEqual(new Set(['natal-shape-star', 'natal-shape-flake']))
    const base = sparkPiece(sparks[0], 0, null, 1, fx.tier.color)
    const natal = natalSparkPiece(sparks[0], 0, 1)
    expect(natal.style.animation).toBe(base.style.animation)
    expect(natal.style['--dist' as never]).toBe(base.style['--dist' as never])
  })

  it('a cor vai na variável do CSS, não no fundo', () => {
    const piece = natalSparkPiece(sparks[0], 0, 1)
    expect(piece.style.background).toBeUndefined()
    expect(NATAL_LEVEL_COLORS).toContain(piece.style['--natal-c' as never])
  })

  it('cresce com a escala do ponto', () => {
    expect(Number(natalSparkPiece(sparks[0], 0, 2).style.width)).toBeGreaterThan(
      Number(natalSparkPiece(sparks[0], 0, 1).style.width)
    )
  })
})

describe('natalOrbitColor', () => {
  it('reveza vermelho, verde e dourado', () => {
    expect([0, 1, 2, 3].map(natalOrbitColor)).toEqual([
      NATAL_LEVEL_COLORS[0],
      NATAL_LEVEL_COLORS[1],
      NATAL_LEVEL_COLORS[2],
      NATAL_LEVEL_COLORS[0]
    ])
  })
})
