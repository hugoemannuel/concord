import { describe, expect, it } from 'vitest'
import type { Palpite } from '../api/palpites'
import { hasManageAction, manageActions } from './gerenciar'

const base: Palpite = {
  id: 'p1',
  call_id: 'c1',
  sharer_id: 'mugis',
  opener_id: 'ana',
  question: 'Mugis ganha essa?',
  option_a: 'Ganha',
  option_b: 'Perde',
  mode: 'manual',
  status: 'open',
  winner: '',
  closes_at: '2026-12-03T12:03:00Z',
  created_at: '2026-12-03T12:00:00Z',
  total_a: 0,
  total_b: 0,
  count_a: 0,
  count_b: 0,
  auto: null,
  my: null
}
const p = (over: Partial<Palpite> = {}): Palpite => ({ ...base, ...over })

describe('manageActions', () => {
  it('travar aberto, marcar no manual; aberto, cancelar direto como sempre', () => {
    expect(manageActions(p(), 'ana', false)).toEqual({
      lock: true,
      resolve: true,
      cancel: true,
      cancelRequest: false
    })
    expect(manageActions(p(), 'bia', true)).toEqual({
      lock: false,
      resolve: false,
      cancel: true,
      cancelRequest: false
    })
  })

  it('travado: quem abriu, transmite ou palpitou só pede o cancelamento', () => {
    expect(manageActions(p({ status: 'locked' }), 'mugis', false)).toEqual({
      lock: false,
      resolve: true,
      cancel: true,
      cancelRequest: true
    })
    const inGame = p({
      mode: 'lol',
      status: 'locked',
      auto: { riot_id: 'M#BR1', state: 'in_game' }
    })
    expect(manageActions(inGame, 'ana', false)).toMatchObject({ cancel: true, cancelRequest: true })
    const staked = {
      status: 'locked' as const,
      my: { option: 'a' as const, points: 50, payout: 0 }
    }
    expect(manageActions(p(staked), 'bia', false)).toMatchObject({
      cancel: true,
      cancelRequest: true
    })
  })

  it('travado: quem modera sem palpite cancela direto; com palpite, pede', () => {
    expect(manageActions(p({ status: 'locked' }), 'mod', true)).toMatchObject({
      cancel: true,
      cancelRequest: false
    })
    const staked = {
      status: 'locked' as const,
      my: { option: 'a' as const, points: 50, payout: 0 }
    }
    expect(manageActions(p(staked), 'mod', true)).toMatchObject({
      cancel: true,
      cancelRequest: true
    })
  })

  it('sem nada para fazer', () => {
    const none = manageActions(p({ status: 'locked', mode: 'lol' }), 'bia', false)
    expect(none).toEqual({ lock: false, resolve: false, cancel: false, cancelRequest: false })
    expect(hasManageAction(none)).toBe(false)
    expect(hasManageAction({ ...none, cancel: true })).toBe(true)
  })
})
