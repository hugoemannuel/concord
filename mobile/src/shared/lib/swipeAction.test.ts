import { PULL_MAX, PULL_TRIGGER, pullOf, pullTriggers } from './swipeAction'

describe('pullOf', () => {
  it('segue o dedo até o ponto e daí em diante resiste, sem passar do limite', () => {
    expect(pullOf(-20, 'left')).toBe(-20)
    expect(pullOf(20, 'right')).toBe(20)
    expect(pullOf(-PULL_TRIGGER - 20, 'left')).toBe(-PULL_TRIGGER - 5)
    expect(pullOf(900, 'right')).toBe(PULL_MAX)
  })

  it('para baixo anda junto com o dedo, e para cima fica no lugar', () => {
    expect(pullOf(20, 'down')).toBe(20)
    expect(pullOf(-20, 'down')).toBeCloseTo(0)
  })

  it('para o outro lado não sai do lugar', () => {
    expect(pullOf(50, 'left')).toBeCloseTo(0)
    expect(pullOf(-50, 'right')).toBeCloseTo(0)
  })
})

describe('pullTriggers', () => {
  it('vale a partir do ponto, no lado certo', () => {
    expect(pullTriggers(-PULL_TRIGGER, 0, 'left')).toBe(true)
    expect(pullTriggers(-PULL_TRIGGER + 1, 0, 'left')).toBe(false)
    expect(pullTriggers(PULL_TRIGGER, 0, 'left')).toBe(false)
    expect(pullTriggers(PULL_TRIGGER, 0, 'right')).toBe(true)
  })

  it('um empurrão rápido vale antes do ponto; um tremido, não', () => {
    expect(pullTriggers(40, 1200, 'right')).toBe(true)
    expect(pullTriggers(10, 1200, 'right')).toBe(false)
  })

  it('voltando com força o dedo desiste', () => {
    expect(pullTriggers(PULL_TRIGGER + 10, -1200, 'right')).toBe(false)
  })
})
