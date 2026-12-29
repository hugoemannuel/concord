import { describe, expect, it } from 'vitest'
import type { MatchView, SeatView } from '../api/salinhas'
import {
  cardAction,
  filledCount,
  freeLabel,
  freeSeats,
  isCaptain,
  matchPath,
  startsLabel
} from './matches'

function seat(
  side: 'a' | 'b',
  position: number,
  user: string | null = null,
  placeholder = false
): SeatView {
  return { side, position, user_id: user, placeholder }
}

function match(over: Partial<MatchView> = {}): MatchView {
  return {
    id: 'm1',
    kind: 'vagas',
    audience: 'network',
    server: { id: 'toca', name: 'Toca', icon_url: null },
    challenger: null,
    channel_id: 'c1',
    channel_name: 'Jogatina',
    created_by: 'ana',
    game: 'Valorant',
    note: '',
    starts_at: '2026-12-18T21:00:00',
    team_size: 4,
    status: 'open',
    seats: [seat('a', 0, 'ana'), seat('a', 1, null, true), seat('a', 2), seat('a', 3)],
    ...over
  }
}

describe('vagas', () => {
  it('conta só os lugares sem ninguém e sem "já temos"', () => {
    expect(freeSeats(match())).toBe(2)
    expect(filledCount(match())).toBe(2)
  })

  it('rótulo das vagas livres', () => {
    expect(freeLabel(0)).toBe('Time completo')
    expect(freeLabel(1)).toBe('1 vaga livre')
    expect(freeLabel(3)).toBe('3 vagas livres')
  })

  it('quem já tem lugar vê "mine"; time completo vira "full"', () => {
    expect(cardAction(match(), { userId: 'bia', serverIds: [] })).toEqual({ kind: 'claim' })
    expect(cardAction(match(), { userId: 'ana', serverIds: [] })).toEqual({ kind: 'mine' })
    const full = match({ seats: [seat('a', 0, 'ana'), seat('a', 1, 'bia')] })
    expect(cardAction(full, { userId: 'caio', serverIds: [] })).toEqual({ kind: 'full' })
  })

  it('o primeiro lugar é o do capitão', () => {
    expect(isCaptain(match(), 'ana')).toBe(true)
    expect(isCaptain(match(), 'bia')).toBe(false)
  })

  it('caminho da partida', () => {
    expect(matchPath('m1')).toBe('/melhorias/salinhas-em-jogo/m1')
  })
})

describe('duelo', () => {
  const duel = (challenger: MatchView['challenger'] = null): MatchView =>
    match({
      kind: 'duelo',
      team_size: 2,
      challenger,
      seats: [
        seat('a', 0, 'ana'),
        seat('a', 1),
        seat('b', 0, challenger ? 'bia' : null),
        seat('b', 1)
      ]
    })

  it('quem gerencia outro servidor aceita o desafio em nome dele', () => {
    expect(cardAction(duel(), { userId: 'bia', serverIds: ['cla'], manages: ['cla'] })).toEqual({
      kind: 'accept',
      serverId: 'cla'
    })
    expect(cardAction(duel(), { userId: 'lia', serverIds: ['cla'] })).toEqual({
      kind: 'needsManager'
    })
    expect(cardAction(duel(), { userId: 'zeca', serverIds: [] })).toEqual({ kind: 'none' })
  })

  it('cada um pega lugar no lado do próprio servidor', () => {
    expect(cardAction(duel(), { userId: 'caio', serverIds: ['toca'] })).toEqual({
      kind: 'claim',
      side: 'a'
    })
    const accepted = duel({ id: 'cla', name: 'Clã', icon_url: null })
    expect(cardAction(accepted, { userId: 'duda', serverIds: ['cla'] })).toEqual({
      kind: 'claim',
      side: 'b'
    })
    expect(cardAction(accepted, { userId: 'edu', serverIds: ['outro'] })).toEqual({ kind: 'none' })
  })
})

describe('startsLabel', () => {
  const now = new Date(2026, 11, 18, 15, 0)
  it('hoje, amanhã e o dia da semana', () => {
    expect(startsLabel(new Date(2026, 11, 18, 21, 0).toISOString(), now)).toBe('Hoje, 21:00')
    expect(startsLabel(new Date(2026, 11, 19, 20, 5).toISOString(), now)).toBe('Amanhã, 20:05')
    expect(startsLabel(new Date(2026, 11, 20, 16, 0).toISOString(), now)).toBe('Dom, 16:00')
  })
})
