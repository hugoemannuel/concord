import { ApiError, request } from '../../../shared/api/client'
import { fetchNameVote, removeName, requestNameVoteInvite, suggestName, unvoteName, voteName } from './nameVote'

jest.mock('../../../shared/api/client', () => ({ ...jest.requireActual('../../../shared/api/client'), request: jest.fn() }))
const mockRequest = jest.mocked(request)

beforeEach(() => mockRequest.mockReset())

describe('api da votação do nome', () => {
  it('sem votação ligada (404) é null; outro erro sobe', async () => {
    mockRequest.mockRejectedValueOnce(new ApiError(404, 'x'))
    await expect(fetchNameVote()).resolves.toBeNull()
    mockRequest.mockRejectedValueOnce(new ApiError(500, 'x'))
    await expect(fetchNameVote()).rejects.toThrow()
  })

  it('cada ação vai para a rota dela', () => {
    void suggestName('Papo')
    void voteName('n1')
    void unvoteName()
    void removeName('n/1')
    void requestNameVoteInvite()
    expect(mockRequest.mock.calls).toEqual([
      ['/name-vote/suggestions', { method: 'POST', body: '{"name":"Papo"}' }],
      ['/name-vote/vote', { method: 'PUT', body: '{"suggestion_id":"n1"}' }],
      ['/name-vote/vote', { method: 'DELETE' }],
      ['/name-vote/suggestions/n%2F1', { method: 'DELETE' }],
      ['/name-vote/invite', { method: 'POST' }]
    ])
  })
})
