import { act, renderHook } from '@testing-library/react-native'
import { createPoll, endPoll, votePoll } from '../api/polls'
import type { Message } from '../api/messages'
import { usePollActions } from './usePollActions'

jest.mock('../api/polls', () => ({ createPoll: jest.fn().mockResolvedValue({}), votePoll: jest.fn(), endPoll: jest.fn() }))

const room = { kind: 'channel' as const, id: 'c1' }
const msg = { id: 'm1', author_id: 'a', content: '', created_at: '' } as Message
const poll = { question: 'Q', answers: [], allow_multiselect: false, expires_at: '', total_voters: 1 }

describe('usePollActions', () => {
  it('votar e encerrar aplicam a enquete que voltou; criar publica na sala', async () => {
    const patch = jest.fn()
    jest.mocked(votePoll).mockResolvedValue(poll)
    jest.mocked(endPoll).mockResolvedValue({ ...poll, ended_at: 'x' })
    const { result } = await renderHook(() => usePollActions(room, patch))
    await act(async () => result.current.votePoll(msg, [1]))
    expect(votePoll).toHaveBeenCalledWith(room, 'm1', [1])
    expect(patch.mock.calls[0][1](msg).poll).toEqual(poll)
    await act(async () => result.current.endPoll(msg))
    expect(patch.mock.calls[1][1](msg).poll.ended_at).toBe('x')
    const input = { question: 'Q', answers: [{ text: 'a' }, { text: 'b' }], duration_hours: 1, allow_multiselect: false }
    await act(async () => result.current.createPoll(input))
    expect(createPoll).toHaveBeenCalledWith(room, input)
  })
})
