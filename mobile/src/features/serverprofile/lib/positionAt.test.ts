import { positionAt } from './positionAt'

describe('positionAt', () => {
  it('cada terço da imagem é uma posição; o meio é o centro', () => {
    expect(positionAt(0, 0)).toBe('top-left')
    expect(positionAt(0.5, 0.5)).toBe('')
    expect(positionAt(0.9, 0.5)).toBe('right')
    expect(positionAt(0.5, 1)).toBe('bottom')
  })

  it('o dedo fora da imagem fica na borda', () => {
    expect(positionAt(-3, 9)).toBe('bottom-left')
  })
})
