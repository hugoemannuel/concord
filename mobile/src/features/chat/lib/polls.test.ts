import type { Poll } from '../api/messages'
import {
  applyPollUpdate,
  isPollClosed,
  pollDraftError,
  pollDraftToInput,
  pollPercent,
  pollTimeLeft,
  pollHint,
  pollWinners,
  votesLabel,
  type PollDraft
} from './polls'

const NOW = new Date('2026-10-24T12:00:00Z').getTime()

function poll(overrides: Partial<Poll> = {}): Poll {
  return {
    question: 'Jantar?',
    answers: [
      { answer_id: 1, text: 'Pizza', emoji: '🍕', count: 2, me_voted: false },
      { answer_id: 2, text: 'Sushi', count: 1, me_voted: true }
    ],
    allow_multiselect: false,
    expires_at: new Date(NOW + 3 * 3_600_000).toISOString(),
    total_voters: 3,
    ...overrides
  }
}

describe('isPollClosed / pollTimeLeft', () => {
  it('aberta mostra quanto falta', () => {
    expect(isPollClosed(poll(), NOW)).toBe(false)
    expect(pollTimeLeft(poll(), NOW)).toBe('Faltam 3 h')
    expect(pollTimeLeft(poll({ expires_at: new Date(NOW + 90_000).toISOString() }), NOW)).toBe(
      'Faltam 2 min'
    )
    expect(
      pollTimeLeft(poll({ expires_at: new Date(NOW + 49 * 3_600_000).toISOString() }), NOW)
    ).toBe('Faltam 2 dias')
  })

  it('encerra pelo prazo ou pelo autor', () => {
    expect(isPollClosed(poll({ expires_at: new Date(NOW).toISOString() }), NOW)).toBe(true)
    expect(isPollClosed(poll({ ended_at: new Date(NOW).toISOString() }), NOW)).toBe(true)
    expect(pollTimeLeft(poll({ ended_at: new Date(NOW).toISOString() }), NOW)).toBe('Encerrada')
  })
})

describe('pollPercent / pollWinners', () => {
  it('arredonda e não divide por zero', () => {
    expect(pollPercent(2, 3)).toBe(67)
    expect(pollPercent(0, 0)).toBe(0)
  })

  it('aponta os mais votados, inclusive empates, e nenhum sem votos', () => {
    expect(pollWinners(poll())).toEqual([1])
    const tie = poll()
    tie.answers[1].count = 2
    expect(pollWinners(tie)).toEqual([1, 2])
    expect(pollWinners(poll({ answers: poll().answers.map((a) => ({ ...a, count: 0 })) }))).toEqual(
      []
    )
  })
})

describe('applyPollUpdate', () => {
  const incoming = poll({
    answers: [
      { answer_id: 1, text: 'Pizza', emoji: '🍕', count: 3, me_voted: false },
      { answer_id: 2, text: 'Sushi', count: 0, me_voted: false }
    ],
    total_voters: 3
  })

  it('voto de outra pessoa: atualiza contagens e mantém o meu me_voted', () => {
    const next = applyPollUpdate(
      poll(),
      { poll: incoming, voter_id: 'outro', voter_answer_ids: [1] },
      'eu'
    )
    expect(next.answers.map((a) => a.count)).toEqual([3, 0])
    expect(next.answers.map((a) => a.me_voted)).toEqual([false, true])
  })

  it('meu voto: me_voted segue o que votei (vazio = removi)', () => {
    const voted = applyPollUpdate(
      poll(),
      { poll: incoming, voter_id: 'eu', voter_answer_ids: [1] },
      'eu'
    )
    expect(voted.answers.map((a) => a.me_voted)).toEqual([true, false])
    const removed = applyPollUpdate(
      poll(),
      { poll: incoming, voter_id: 'eu', voter_answer_ids: [] },
      'eu'
    )
    expect(removed.answers.map((a) => a.me_voted)).toEqual([false, false])
  })
})
