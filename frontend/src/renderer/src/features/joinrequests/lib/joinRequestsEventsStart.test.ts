import { beforeEach, describe, expect, it, vi } from 'vitest'

const h = vi.hoisted(() => ({
  listener: null as ((e: { type: string; payload: unknown }) => void) | null,
  load: vi.fn(),
  loadCounts: vi.fn(),
  fetchServers: vi.fn(),
  success: vi.fn(),
  servers: [] as { id: string; name: string }[]
}))
vi.mock('../../../shared/api/ws', () => ({
  onWsEvent: (fn: (e: { type: string; payload: unknown }) => void) => {
    h.listener = fn
    return () => {}
  }
}))
vi.mock('../api/joinRequests', () => ({}))
vi.mock('../../../shared/store/toastStore', () => ({ showToast: { success: h.success } }))
vi.mock('../../servers/store/serverStore', () => ({
  useServerStore: { getState: () => ({ fetchServers: h.fetchServers, servers: h.servers }) }
}))

import { useJoinRequestsStore } from '../store/joinRequestsStore'
import { usePendingCountsStore } from '../store/pendingCountsStore'
import { startJoinRequestsEvents } from './joinRequestsEventsStart'

describe('startJoinRequestsEvents', () => {
  beforeEach(() => {
    h.load.mockReset().mockResolvedValue(undefined)
    h.fetchServers.mockReset()
    h.success.mockReset()
    h.servers = []
    useJoinRequestsStore.setState({ pending: { s1: [] }, load: h.load })
    h.loadCounts.mockReset()
    usePendingCountsStore.setState({ load: h.loadCounts })
    startJoinRequestsEvents()
  })

  it('server:join_requests de servidor carregado: recarrega', () => {
    h.listener?.({ type: 'server:join_requests', payload: { server_id: 's1' } })
    expect(h.load).toHaveBeenCalledWith('s1')
  })

  it('server:join_requests de servidor que não abri: relê só a contagem', () => {
    h.listener?.({ type: 'server:join_requests', payload: { server_id: 's2' } })
    expect(h.load).not.toHaveBeenCalled()
    expect(h.loadCounts).toHaveBeenCalledOnce()
  })

  it('aprovado: recarrega os servidores e avisa com o nome', async () => {
    h.fetchServers.mockImplementation(async () => {
      h.servers = [{ id: 's9', name: 'Clube dos Jogos' }]
    })
    h.listener?.({ type: 'join_request:resolved', payload: { server_id: 's9', approved: true } })
    await vi.waitFor(() => expect(h.success).toHaveBeenCalledWith('Você entrou em Clube dos Jogos!'))
  })

  it('recusado: não avisa nem recarrega', () => {
    h.listener?.({ type: 'join_request:resolved', payload: { server_id: 's9', approved: false } })
    expect(h.fetchServers).not.toHaveBeenCalled()
    expect(h.success).not.toHaveBeenCalled()
  })
})
