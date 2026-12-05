import { describe, expect, it } from 'vitest'
import type { Palpite } from '../api/palpites'
import { cancelAction, cancelAsksMe, cancelNotice, keepCancelMine } from './cancelamento'

const base: Palpite = {
  id: 'p1',
  call_id: 'c1',
  sharer_id: 'mugis',
  opener_id: 'ana',
  question: 'Mugis ganha essa?',
  option_a: 'Ganha',
  option_b: 'Perde',
  mode: 'manual',
  status: 'locked',
  winner: '',
  closes_at: '2026-12-03T12:03:00Z',
  created_at: '2026-12-03T12:00:00Z',
  total_a: 100,
  total_b: 100,
  count_a: 1,
  count_b: 1,
  auto: null,
  my: null
}
const p = (over: Partial<Palpite> = {}): Palpite => ({ ...base, ...over })
const staked = { my: { option: 'a' as const, points: 100, payout: 0 } }
const names = (id: string): string => ({ caio: 'Caio' })[id] ?? 'Alguém'

describe('cancelAction', () => {
  it('aberto: como sempre (quem abriu, transmite ou modera cancela direto)', () => {
    expect(cancelAction(p({ status: 'open' }), 'ana', false)).toBe('direct')
    expect(cancelAction(p({ status: 'open' }), 'bia', true)).toBe('direct')
    expect(cancelAction(p({ status: 'open' }), 'bia', false)).toBeNull()
  })

  it('travado: quem abriu, transmite ou palpitou pede; moderador sem palpite cancela direto', () => {
    expect(cancelAction(p(), 'ana', false)).toBe('request')
    expect(cancelAction(p(), 'mugis', false)).toBe('request')
    expect(cancelAction(p(staked), 'bia', false)).toBe('request')
    expect(cancelAction(p(), 'mod', true)).toBe('direct')
    expect(cancelAction(p(staked), 'mod', true)).toBe('request')
    expect(cancelAction(p(), 'bia', false)).toBeNull()
    expect(cancelAction(p(), undefined, true)).toBeNull()
  })

  it('com pedido pendente ninguém pede de novo; encerrado não cancela', () => {
    const pending = { cancel_request: { by: 'caio', accepted: 0, needed: 1 } }
    expect(cancelAction(p({ ...pending }), 'ana', false)).toBeNull()
    expect(cancelAction(p({ ...pending }), 'mod', true)).toBe('direct')
    expect(cancelAction(p({ status: 'resolved' }), 'mod', true)).toBeNull()
  })
})

describe('cancelNotice', () => {
  it('quem pediu vê quantos já aceitaram', () => {
    const req = { cancel_request: { by: 'eu', accepted: 1, needed: 2, mine: 'requested' as const } }
    expect(cancelNotice(p(req), 'eu', names)).toEqual({
      text: 'Pedido de cancelamento enviado. Falta o outro lado aceitar (1 de 2).',
      ask: false
    })
    // O aviso da sala vem sem o mine: quem pediu se reconhece pelo by.
    const room = { cancel_request: { by: 'eu', accepted: 0, needed: 2 } }
    expect(cancelNotice(p(room), 'eu', names)?.text).toContain('(0 de 2)')
  })

  it('quem foi perguntado vê quem pediu e responde', () => {
    const req = { cancel_request: { by: 'caio', accepted: 0, needed: 1, mine: 'pending' as const } }
    expect(cancelNotice(p(req), 'bia', names)).toEqual({
      text: 'Caio pediu para cancelar o palpite.',
      ask: true
    })
    expect(cancelAsksMe(p(req))).toBe(true)
  })

  it('o resto só vê que foi pedido', () => {
    for (const mine of ['none', 'accepted', undefined] as const) {
      const req = { cancel_request: { by: 'caio', accepted: 0, needed: 1, mine } }
      expect(cancelNotice(p(req), 'bia', names)).toEqual({
        text: 'Cancelamento pedido. Aguardando o outro lado.',
        ask: false
      })
      expect(cancelAsksMe(p(req))).toBe(false)
    }
  })

  it('recusado: só quem pediu vê', () => {
    const refused = { cancel_refused: { by: 'eu', retry_at: '2026-12-03T12:10:00Z' } }
    expect(cancelNotice(p(refused), 'eu', names)).toEqual({
      text: 'O outro lado não aceitou cancelar.',
      ask: false
    })
    expect(cancelNotice(p(refused), 'bia', names)).toBeNull()
    expect(cancelNotice(p(), 'eu', names)).toBeNull()
    // Encerrado: nada.
    expect(cancelNotice(p({ status: 'cancelled', ...refused }), 'eu', names)).toBeNull()
  })
})

describe('keepCancelMine', () => {
  it('o aviso da sala (sem mine) guarda o mine do mesmo pedido', () => {
    const prev = p({ cancel_request: { by: 'caio', accepted: 0, needed: 2, mine: 'pending' } })
    const next = p({ cancel_request: { by: 'caio', accepted: 1, needed: 2 } })
    expect(keepCancelMine(prev, next).cancel_request).toEqual({
      by: 'caio',
      accepted: 1,
      needed: 2,
      mine: 'pending'
    })
    // Outro pedido (ou sem pedido): fica como veio.
    const other = p({ cancel_request: { by: 'ana', accepted: 0, needed: 2 } })
    expect(keepCancelMine(prev, other)).toBe(other)
    expect(keepCancelMine(prev, p())).toEqual(p())
  })
})
