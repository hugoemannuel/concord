import { describe, expect, it } from 'vitest'
import { medalNumber } from './coracaoMedal'

describe('medalNumber', () => {
  it('Coração da Salinha: a posição de 1 a 10 vira o número da medalha', () => {
    expect(medalNumber('coracao', 1)).toBe(1)
    expect(medalNumber('coracao', 10)).toBe(10)
  })
  it('sem posição (perfil de outra pessoa sem o valor) ou fora do top 10: sem medalha', () => {
    expect(medalNumber('coracao', undefined)).toBeNull()
    expect(medalNumber('coracao', 0)).toBeNull()
    expect(medalNumber('coracao', 11)).toBeNull()
  })
  it('outras badges nunca têm medalha', () => {
    expect(medalNumber('top10', 3)).toBeNull()
  })
})
