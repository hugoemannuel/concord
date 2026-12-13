import { describe, expect, it } from 'vitest'
import { canRequest, declinedText, joinActionView } from './joinStatus'

const now = new Date('2026-12-13T12:00:00Z')

describe('declinedText', () => {
  it('arredonda as horas para cima', () => {
    expect(declinedText('2026-12-14T06:30:00Z', now)).toBe('Pedido recusado. Você pode pedir de novo em 19 h.')
  })
  it('nunca mostra menos de 1 h', () => {
    expect(declinedText('2026-12-13T12:05:00Z', now)).toBe('Pedido recusado. Você pode pedir de novo em 1 h.')
    expect(declinedText('2026-12-13T11:00:00Z', now)).toBe('Pedido recusado. Você pode pedir de novo em 1 h.')
  })
  it('sem retry_at: só o aviso da recusa', () => {
    expect(declinedText(undefined, now)).toBe('Pedido recusado.')
  })
})

describe('canRequest', () => {
  it('só no estado none', () => {
    expect(canRequest({ state: 'none' })).toBe(true)
    for (const state of ['pending', 'declined', 'member', 'banned', 'unavailable'] as const) {
      expect(canRequest({ state })).toBe(false)
    }
  })
})

describe('joinActionView', () => {
  it('none, pending e declined têm ação; o resto, nada', () => {
    expect(joinActionView({ state: 'none' }, now)).toEqual({ kind: 'request' })
    expect(joinActionView({ state: 'pending' }, now)).toEqual({ kind: 'pending' })
    expect(joinActionView({ state: 'declined', retry_at: '2026-12-13T14:00:00Z' }, now)).toEqual({
      kind: 'declined',
      text: 'Pedido recusado. Você pode pedir de novo em 2 h.'
    })
    for (const state of ['member', 'banned', 'unavailable'] as const) {
      expect(joinActionView({ state }, now)).toBeNull()
    }
    expect(joinActionView(null, now)).toBeNull()
  })
})
