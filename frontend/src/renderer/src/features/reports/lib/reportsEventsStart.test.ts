import { beforeEach, describe, expect, it, vi } from 'vitest'

type Listener = (event: { type: string; payload: unknown }) => void
let listener: Listener | null = null

vi.mock('../../../shared/api/ws', () => ({
  onWsEvent: (fn: Listener) => {
    listener = fn
    return () => {
      listener = null
    }
  }
}))

const serverStore = {
  byServer: {} as Record<string, unknown[]>,
  openCount: {} as Record<string, number>,
  activeFilter: {} as Record<string, { status?: string; target_type?: string }>,
  load: vi.fn().mockResolvedValue(undefined),
  loadCount: vi.fn().mockResolvedValue(undefined)
}

const salinhaStore = {
  canManage: false,
  reports: null as unknown[] | null,
  activeFilter: {},
  loadSummary: vi.fn().mockResolvedValue(undefined),
  load: vi.fn().mockResolvedValue(undefined)
}

vi.mock('../store/serverReportsStore', () => ({
  useServerReportsStore: { getState: () => serverStore }
}))

vi.mock('../store/salinhaReportsStore', () => ({
  useSalinhaReportsStore: { getState: () => salinhaStore }
}))

import { startReportsEvents } from './reportsEventsStart'

describe('reportsEventsStart', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    serverStore.byServer = {}
    serverStore.openCount = {}
    salinhaStore.canManage = false
    salinhaStore.reports = null
  })

  it('recarrega servidor monitorado em server:reports e resumo/lista em salinha:reports', () => {
    const stop = startReportsEvents()
    serverStore.openCount = { s1: 2 }
    serverStore.byServer = { s1: [] }
    listener?.({ type: 'server:reports', payload: { server_id: 's1' } })
    expect(serverStore.loadCount).toHaveBeenCalledWith('s1')
    expect(serverStore.load).toHaveBeenCalledWith('s1', undefined)

    salinhaStore.reports = []
    listener?.({ type: 'salinha:reports', payload: {} })
    expect(salinhaStore.loadSummary).toHaveBeenCalled()
    expect(salinhaStore.load).toHaveBeenCalledWith({})
    stop()
  })
})
