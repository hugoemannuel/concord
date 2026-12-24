import { describe, expect, it } from 'vitest'
import { guestIdsOf, isGuestOf } from './guestRoster'
import type { CallParticipant } from '../../call/api/calls'

const p = (user_id: string, guest_of?: string): CallParticipant => ({
  call_id: 'c',
  user_id,
  role: 'member',
  joined_at: '',
  guest_of
})

describe('visitantes da call', () => {
  it('só quem é visitante do servidor desta call', () => {
    const call = { id: 'c', type: 'channel', server_id: 'srv' } as never
    expect(guestIdsOf({ call, participants: [p('a'), p('b', 'srv'), p('c', 'outro')] })).toEqual([
      'b'
    ])
  })

  it('DM não tem visitante', () => {
    expect(guestIdsOf({ call: null, participants: [p('b', 'srv')] })).toEqual([])
  })
})

describe('selo Visitante na lista do canal de voz', () => {
  it('visitante deste servidor leva o selo', () => {
    expect(isGuestOf(p('ana', 'meu'), 'meu')).toBe(true)
  })

  it('com vaga numa partida de outro servidor, no próprio servidor não é visitante', () => {
    expect(isGuestOf(p('hugo', 'game-kingdom'), 'meu')).toBe(false)
  })

  it('membro comum ou servidor desconhecido: sem selo', () => {
    expect(isGuestOf(p('ana'), 'meu')).toBe(false)
    expect(isGuestOf(p('ana', 'meu'), undefined)).toBe(false)
  })
})
