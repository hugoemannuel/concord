import { describe, expect, it } from 'vitest'
import { levelUpEffects } from './levels'
import { screenSceneFor } from './screenScene'

describe('screenSceneFor (cena em tela cheia da sua subida)', () => {
  it('só os marcos têm cena: 13, 14, 22 e 24 são subidas comuns', () => {
    for (const level of [13, 14, 22, 24]) {
      expect(screenSceneFor(level, level - 1), `nível ${level}`).toBeNull()
    }
    expect(screenSceneFor(23, 22)).toBeNull()
    expect(screenSceneFor(24, 24)).toBeNull()
    expect(screenSceneFor(20, 19)?.kind).toBe('shockwave')
  })

  it('pulando um marco, a cena é a do marco (sem cena de nível no caminho)', () => {
    expect(screenSceneFor(13, 9)?.kind).toBe('coins')
    expect(screenSceneFor(24, 19)?.kind).toBe('shockwave')
  })

  it('os marcos continuam iguais (número, rótulo e lendário)', () => {
    const shock = screenSceneFor(20, 19)!
    expect(shock.label).toBe('Marco 20 · Onda dourada')
    expect(shock.numberText).toBe('20')
    expect(shock.budget).toBe(levelUpEffects(20, 19).milestoneParticles)
    const legendary = screenSceneFor(100, 99)!
    expect(legendary.kind).toBe('legendary')
    expect(legendary.numberText).toBe('LENDÁRIO')
    expect(legendary.label).toBe('Nível 100')
    expect(legendary.crown).toBe(true)
    // A coroação desenha a palavra e a coroa no canvas.
    expect(screenSceneFor(100, 99)?.drawsNumber).toBe(true)
    expect(screenSceneFor(20, 19)?.drawsNumber).toBe(false)
    expect(screenSceneFor(80, 79)?.drawsNumber).toBe(true)
    expect(screenSceneFor(50, 49)?.drawsNumber).toBe(true)
  })
})
