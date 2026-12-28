import { phased, sampled, valueAt } from './loopStops'

describe('pontos de uma animação em laço', () => {
  it('com atraso, começa e termina no mesmo valor e guarda a ordem', () => {
    const { inputRange, outputRange } = phased([[0, 1], [0.5, 0], [1, 1]], 0.25)
    expect(inputRange).toEqual([0, 0.25, 0.75, 0.75, 1])
    expect(outputRange).toEqual([0.5, 0, 1, 1, 0.5])
  })

  it('o que recomeça de longe pula no meio, sem voltar pelo caminho', () => {
    const { inputRange, outputRange } = phased([[0, 0], [1, 10]], 0.75)
    expect(inputRange).toEqual([0, 0.25, 0.25, 1])
    expect(outputRange).toEqual([7.5, 10, 0, 7.5])
  })

  it('sem atraso são os próprios pontos; a amostra cobre de 0 a 1', () => {
    expect(phased([[0, 0], [1, 10]], 0)).toEqual({ inputRange: [0, 1], outputRange: [0, 10] })
    expect(sampled(3, (t) => t * 2)).toEqual({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 2] })
    expect(valueAt([[0, 0], [1, 10]], 0.3)).toBeCloseTo(3)
  })
})
