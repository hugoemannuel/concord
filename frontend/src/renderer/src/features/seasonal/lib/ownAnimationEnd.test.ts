import { describe, expect, it } from 'vitest'
import { isOwnAnimationEnd } from './ownAnimationEnd'

const el = {}
const child = {}

describe('fim da animação do próprio elemento', () => {
  it('vale quando quem terminou foi o próprio elemento', () => {
    expect(isOwnAnimationEnd({ target: el, currentTarget: el, pseudoElement: '' })).toBe(true)
  })

  it('não vale para a animação de um filho (as faíscas, a poeira do trenó)', () => {
    expect(isOwnAnimationEnd({ target: child, currentTarget: el, pseudoElement: '' })).toBe(false)
  })

  it('não vale para um pseudo-elemento dele: o clarão do estouro acaba antes dos fogos', () => {
    // Regressão: o evento do ::before chega com target === currentTarget.
    expect(isOwnAnimationEnd({ target: el, currentTarget: el, pseudoElement: '::before' })).toBe(false)
  })
})
