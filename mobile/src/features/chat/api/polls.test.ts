import { request } from '../../../shared/api/client'
import { createPoll, endPoll, votePoll } from './polls'

jest.mock('../../../shared/api/client', () => ({ request: jest.fn().mockResolvedValue({}) }))

describe('api de enquetes', () => {
  it('cria, vota e encerra nas rotas do desktop', async () => {
    const input = { question: 'Jantar?', answers: [{ text: 'Pizza' }, { text: 'Sushi' }], duration_hours: 24, allow_multiselect: false }
    await createPoll({ kind: 'channel', id: 'c1' }, input)
    expect(request).toHaveBeenLastCalledWith('/channels/c1/polls', { method: 'POST', body: JSON.stringify(input) })
    await votePoll({ kind: 'conversation', id: 'd1' }, 'm1', [2])
    expect(request).toHaveBeenLastCalledWith('/conversations/d1/messages/m1/poll/votes', { method: 'PUT', body: '{"answer_ids":[2]}' })
    await endPoll({ kind: 'channel', id: 'c1' }, 'm1')
    expect(request).toHaveBeenLastCalledWith('/channels/c1/messages/m1/poll/end', { method: 'POST' })
  })
})
