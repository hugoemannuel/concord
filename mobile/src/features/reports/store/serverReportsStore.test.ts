const mockFetchList = jest.fn()
const mockFetchCount = jest.fn()
const mockResolve = jest.fn()

jest.mock('../api/reports', () => ({
  fetchServerReports: (...a: unknown[]) => mockFetchList(...a),
  fetchServerReportsCount: (...a: unknown[]) => mockFetchCount(...a),
  resolveServerReport: (...a: unknown[]) => mockResolve(...a)
}))

import { useServerReportsStore } from './serverReportsStore'

const report = (id: string, status: 'open' | 'resolved' | 'dismissed' = 'open') => ({
  id,
  target_type: 'message' as const,
  destination: 'server' as const,
  status,
  category: 'harassment',
  details: '',
  reporter_id: 'u1',
  evidence_snapshot: {},
  resolution_note: '',
  created_at: '2026-12-14T10:00:00Z'
})

beforeEach(() => {
  jest.clearAllMocks()
  useServerReportsStore.getState().reset()
})

describe('serverReportsStore', () => {
  it('carrega lista, contagem e atualiza ao resolver no filtro "open"', async () => {
    mockFetchList.mockResolvedValueOnce([report('r1')])
    mockFetchCount.mockResolvedValueOnce({ open_count: 1 })
    await useServerReportsStore.getState().load('s1', { status: 'open' })
    await useServerReportsStore.getState().loadCount('s1')
    expect(useServerReportsStore.getState().byServer.s1).toHaveLength(1)
    expect(useServerReportsStore.getState().openCount.s1).toBe(1)

    mockResolve.mockResolvedValueOnce(report('r1', 'resolved'))
    await useServerReportsStore.getState().resolve('s1', 'r1', 'resolved', 'resolvido')
    expect(useServerReportsStore.getState().byServer.s1).toEqual([])
    expect(useServerReportsStore.getState().openCount.s1).toBe(0)
  })

  it('quando filtro está vazio, atualiza o item na lista em vez de remover', async () => {
    mockFetchList.mockResolvedValueOnce([report('r2')])
    await useServerReportsStore.getState().load('s1')
    mockResolve.mockResolvedValueOnce(report('r2', 'dismissed'))
    await useServerReportsStore.getState().resolve('s1', 'r2', 'dismissed', '')
    expect(useServerReportsStore.getState().byServer.s1[0].status).toBe('dismissed')
  })
})
