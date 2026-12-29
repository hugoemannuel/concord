import type { MatchView, SeatView } from '../api/salinhas'
import type { MatchActions } from '../hooks/useMatchActions'

export function seat(
  side: 'a' | 'b',
  position: number,
  user: string | null = null,
  placeholder = false
): SeatView {
  return {
    side,
    position,
    user_id: user,
    display_name: user ? user.toUpperCase() : undefined,
    placeholder
  }
}

/** Vagas da Toca: Ana publicou, um "já temos" e duas livres. */
export function vagas(over: Partial<MatchView> = {}): MatchView {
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

/** Duelo 2x2 da Toca; com `cla`, o Clã já aceitou (Bia é a capitã do lado B). */
export function duelo(cla = false, over: Partial<MatchView> = {}): MatchView {
  return vagas({
    kind: 'duelo',
    team_size: 2,
    challenger: cla ? { id: 'cla', name: 'Clã', icon_url: null } : null,
    seats: [seat('a', 0, 'ana'), seat('a', 1), seat('b', 0, cla ? 'bia' : null), seat('b', 1)],
    ...over
  })
}

export function noActions(busy: string | null = null): MatchActions {
  const noop = (): void => {}
  return {
    busy,
    claim: noop,
    accept: noop,
    release: noop,
    undo: noop,
    cancel: noop,
    kick: noop,
    joinCall: noop
  }
}
