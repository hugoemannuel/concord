const mockApi = {
  fetchPendingRequests: jest.fn(),
  approveJoinRequest: jest.fn(),
  declineJoinRequest: jest.fn()
}
jest.mock('../api/joinRequests', () => ({
  fetchPendingRequests: (...a: unknown[]) => mockApi.fetchPendingRequests(...a),
  approveJoinRequest: (...a: unknown[]) => mockApi.approveJoinRequest(...a),
  declineJoinRequest: (...a: unknown[]) => mockApi.declineJoinRequest(...a)
}))

import { useJoinRequestsStore } from './joinRequestsStore'

const bia = { id: 'r1', user_id: 'u1', username: 'bia', display_name: 'Bia', avatar_url: null, created_at: '' }
const caio = { ...bia, id: 'r2', user_id: 'u2', username: 'caio', display_name: 'Caio' }

describe('joinRequestsStore (app)', () => {
  beforeEach(() => {
    useJoinRequestsStore.setState({ pending: {} })
    Object.values(mockApi).forEach((fn) => fn.mockReset())
  })

  it('load guarda os pendentes do servidor', async () => {
    mockApi.fetchPendingRequests.mockResolvedValue([bia, caio])
    await useJoinRequestsStore.getState().load('s1')
    expect(useJoinRequestsStore.getState().pending.s1).toEqual([bia, caio])
  })

  it('approve e decline tiram da lista; erro deixa como estava', async () => {
    useJoinRequestsStore.setState({ pending: { s1: [bia, caio] } })
    mockApi.approveJoinRequest.mockResolvedValue(undefined)
    await useJoinRequestsStore.getState().approve('s1', 'r1')
    expect(useJoinRequestsStore.getState().pending.s1).toEqual([caio])
    mockApi.declineJoinRequest.mockRejectedValue(new Error('caiu'))
    await expect(useJoinRequestsStore.getState().decline('s1', 'r2')).rejects.toThrow('caiu')
    expect(useJoinRequestsStore.getState().pending.s1).toEqual([caio])
  })

  it('reset limpa os pedidos carregados', () => {
    useJoinRequestsStore.setState({ pending: { s1: [bia, caio] } })
    useJoinRequestsStore.getState().reset()
    expect(useJoinRequestsStore.getState().pending).toEqual({})
  })
})
