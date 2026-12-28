import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  fetchPendingRequests: vi.fn(),
  approveJoinRequest: vi.fn(),
  declineJoinRequest: vi.fn()
}))
vi.mock('../api/joinRequests', () => api)

import { useJoinRequestsStore } from './joinRequestsStore'

const bia = { id: 'r1', user_id: 'u1', username: 'bia', display_name: 'Bia', avatar_url: null, created_at: '' }
const caio = { ...bia, id: 'r2', user_id: 'u2', username: 'caio', display_name: 'Caio' }

describe('joinRequestsStore', () => {
  beforeEach(() => {
    useJoinRequestsStore.setState({ pending: {} })
    Object.values(api).forEach((fn) => fn.mockReset())
  })

  it('load guarda os pendentes do servidor', async () => {
    api.fetchPendingRequests.mockResolvedValue([bia, caio])
    await useJoinRequestsStore.getState().load('s1')
    expect(useJoinRequestsStore.getState().pending.s1).toEqual([bia, caio])
  })

  it('approve tira da lista na hora', async () => {
    useJoinRequestsStore.setState({ pending: { s1: [bia, caio] } })
    api.approveJoinRequest.mockResolvedValue(undefined)
    await useJoinRequestsStore.getState().approve('s1', 'r1')
    expect(api.approveJoinRequest).toHaveBeenCalledWith('s1', 'r1')
    expect(useJoinRequestsStore.getState().pending.s1).toEqual([caio])
  })

  it('decline tira da lista; erro deixa como estava e propaga', async () => {
    useJoinRequestsStore.setState({ pending: { s1: [bia, caio] } })
    api.declineJoinRequest.mockRejectedValue(new Error('caiu'))
    await expect(useJoinRequestsStore.getState().decline('s1', 'r2')).rejects.toThrow('caiu')
    expect(useJoinRequestsStore.getState().pending.s1).toEqual([bia, caio])
    api.declineJoinRequest.mockResolvedValue(undefined)
    await useJoinRequestsStore.getState().decline('s1', 'r2')
    expect(useJoinRequestsStore.getState().pending.s1).toEqual([bia])
  })

  it('reset limpa os pedidos carregados', () => {
    useJoinRequestsStore.setState({ pending: { s1: [bia, caio] } })
    useJoinRequestsStore.getState().reset()
    expect(useJoinRequestsStore.getState().pending).toEqual({})
  })
})
