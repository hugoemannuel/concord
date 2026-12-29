import { renderHook } from '@testing-library/react-native'

let mockListener: ((e: { type: string; payload: unknown }) => void) | null = null
jest.mock('../../../shared/api/ws', () => ({
  onWsEvent: (fn: (e: { type: string; payload: unknown }) => void) => {
    mockListener = fn
    return () => {}
  }
}))
jest.mock('../api/reports', () => ({}))

import { useSalinhaReportsStore } from '../store/salinhaReportsStore'
import { useServerReportsStore } from '../store/serverReportsStore'
import { useReportsSync } from './useReportsSync'

const mockLoad = jest.fn().mockResolvedValue(undefined)
const mockLoadCount = jest.fn().mockResolvedValue(undefined)

beforeEach(() => {
  jest.clearAllMocks()
  useServerReportsStore.setState({
    byServer: { s1: [] },
    openCount: { s1: 1, s2: 0 },
    activeFilter: { s1: { status: 'open' } },
    load: mockLoad,
    loadCount: mockLoadCount
  })
  renderHook(() => useReportsSync())
})

describe('useReportsSync', () => {
  it('recarrega contagem e fila do servidor observado ao receber server:reports', () => {
    mockListener?.({ type: 'server:reports', payload: { server_id: 's1' } })
    expect(mockLoadCount).toHaveBeenCalledWith('s1')
    expect(mockLoad).toHaveBeenCalledWith('s1', { status: 'open' })
  })

  it('quando só a contagem está carregada, atualiza só a contagem', () => {
    mockListener?.({ type: 'server:reports', payload: { server_id: 's2' } })
    expect(mockLoadCount).toHaveBeenCalledWith('s2')
    expect(mockLoad).not.toHaveBeenCalled()
  })

  it('ignora outro servidor não observado ou evento sem server_id', () => {
    mockListener?.({ type: 'server:reports', payload: { server_id: 's9' } })
    mockListener?.({ type: 'server:reports', payload: {} })
    mockListener?.({ type: 'other:event', payload: { server_id: 's1' } })
    expect(mockLoadCount).not.toHaveBeenCalled()
    expect(mockLoad).not.toHaveBeenCalled()
  })

  it('salinha:reports atualiza a contagem do time e, com a tela aberta, a fila no filtro atual', () => {
    const [loadSummary, load] = [jest.fn().mockResolvedValue(undefined), jest.fn().mockResolvedValue(undefined)]
    useSalinhaReportsStore.setState({ reports: null, activeFilter: {}, loadSummary, load })
    mockListener?.({ type: 'salinha:reports', payload: {} })
    expect(loadSummary).toHaveBeenCalledTimes(1)
    expect(load).not.toHaveBeenCalled()

    useSalinhaReportsStore.setState({ reports: [], activeFilter: { status: 'waiting' } })
    mockListener?.({ type: 'salinha:reports', payload: {} })
    expect(load).toHaveBeenCalledWith({ status: 'waiting' })
  })
})
