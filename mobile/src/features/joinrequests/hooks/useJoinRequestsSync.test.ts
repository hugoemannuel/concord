import { renderHook, waitFor } from '@testing-library/react-native'

let mockListener: ((e: { type: string; payload: unknown }) => void) | null = null
const mockLoadServers = jest.fn()
const mockToast = jest.fn()
const mockState = { servers: [] as { id: string; name: string }[] }
jest.mock('../../../shared/api/ws', () => ({
  onWsEvent: (fn: (e: { type: string; payload: unknown }) => void) => {
    mockListener = fn
    return () => {}
  }
}))
jest.mock('../api/joinRequests', () => ({}))
jest.mock('../../../shared/store/toastStore', () => ({ showToast: (...a: unknown[]) => mockToast(...a) }))
jest.mock('../../servers/store/serversStore', () => ({
  useServersStore: { getState: () => ({ load: mockLoadServers, servers: mockState.servers }) }
}))

import { useJoinRequestsStore } from '../store/joinRequestsStore'
import { useJoinRequestsSync } from './useJoinRequestsSync'

const mockLoad = jest.fn()

beforeEach(() => {
  jest.clearAllMocks()
  mockState.servers = []
  mockLoad.mockResolvedValue(undefined)
  useJoinRequestsStore.setState({ pending: { s1: [] }, load: mockLoad })
  renderHook(() => useJoinRequestsSync())
})

describe('useJoinRequestsSync (app)', () => {
  it('lista mudou num servidor aberto: recarrega; noutro, ignora', () => {
    mockListener?.({ type: 'server:join_requests', payload: { server_id: 's1' } })
    mockListener?.({ type: 'server:join_requests', payload: { server_id: 's2' } })
    expect(mockLoad).toHaveBeenCalledTimes(1)
    expect(mockLoad).toHaveBeenCalledWith('s1')
  })

  it('aprovado: recarrega os servidores e avisa com o nome', async () => {
    mockLoadServers.mockImplementation(async () => {
      mockState.servers = [{ id: 's9', name: 'Clube' }]
    })
    mockListener?.({ type: 'join_request:resolved', payload: { server_id: 's9', approved: true } })
    await waitFor(() => expect(mockToast).toHaveBeenCalledWith('Você entrou em Clube!'))
  })

  it('recusado: nada', () => {
    mockListener?.({ type: 'join_request:resolved', payload: { server_id: 's9', approved: false } })
    expect(mockLoadServers).not.toHaveBeenCalled()
  })
})
