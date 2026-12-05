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
  it('manageActions: travar aberto, marcar no manual, cancelar como canCancel', () => {
    expect(manageActions(p(), 'ana', false)).toEqual({ lock: true, resolve: true, cancel: true })
    expect(manageActions(p({ status: 'locked' }), 'mugis', false)).toEqual({
      lock: false,
      resolve: true,
      cancel: true
    })
    expect(manageActions(p(), 'bia', true)).toEqual({ lock: false, resolve: false, cancel: true })
    const inGame = p({
      mode: 'lol',
      status: 'locked',
      auto: { riot_id: 'M#BR1', state: 'in_game' }
    })
    const none = manageActions(inGame, 'ana', false)
    expect(none).toEqual({ lock: false, resolve: false, cancel: false })
    expect(hasManageAction(none)).toBe(false)
    expect(hasManageAction({ ...none, cancel: true })).toBe(true)
  })
})
