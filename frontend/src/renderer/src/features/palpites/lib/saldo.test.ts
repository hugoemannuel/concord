import { describe, expect, it } from 'vitest'
import type { PointsView } from '../api/palpites'
import { balanceOf, pointsAfterEvent } from './saldo'

const view: PointsView = {
  enabled: true,
  points: 112,
  balance_cents: 11258,
  min_stake: 5,
  max_stake: 1000000000,
  no_max_stake: true,
  windows: [60, 180],
  can_play: true,
  blocked: ''
}

describe('balanceOf', () => {
  it('o saldo exato em centavos (o mesmo dos pontos comprados)', () => {
    expect(balanceOf(view)).toBe(11258)
    expect(balanceOf({ ...view, balance_cents: -300 })).toBe(-300)
  })
  it('servidor antigo (sem balance_cents): os pontos inteiros', () => {
    expect(balanceOf({ ...view, balance_cents: undefined })).toBe(11200)
  })
})

describe('pointsAfterEvent', () => {
  it('palpite:pontos troca os pontos e o saldo exato', () => {
    const next = pointsAfterEvent(view, {
      type: 'palpite:pontos',
      payload: { points: 20, balance_cents: 2050 }
    })
    expect(next).toMatchObject({ points: 20, balance_cents: 2050 })
  })

  it('palpite:pontos sem balance_cents (servidor antigo): só os pontos', () => {
    const next = pointsAfterEvent(view, { type: 'palpite:pontos', payload: { points: 20 } })
    expect(next).toMatchObject({ points: 20, balance_cents: undefined })
    expect(balanceOf(next!)).toBe(2000)
  })

  it('creditos:saldo é o mesmo saldo: pontos inteiros e o exato', () => {
    const next = pointsAfterEvent(view, {
      type: 'creditos:saldo',
      payload: { balance_cents: 1250 }
    })
    expect(next).toMatchObject({ points: 12, balance_cents: 1250 })
  })

  it('creditos:saldo com servidor de saldos separados (sem balance_cents) não mexe', () => {
    const old = { ...view, balance_cents: undefined }
    expect(
      pointsAfterEvent(old, { type: 'creditos:saldo', payload: { balance_cents: 1250 } })
    ).toBeNull()
  })

  it('outros eventos não mexem', () => {
    expect(pointsAfterEvent(view, { type: 'message:create', payload: {} })).toBeNull()
  })
})
