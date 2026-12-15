import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({
  fetchServerReports: vi.fn(),
  fetchServerReportsCount: vi.fn(),
  resolveServerReport: vi.fn(),
  fetchSalinhaSummary: vi.fn(),
  fetchSalinhaReports: vi.fn(),
  resolveSalinhaReport: vi.fn()
}))

vi.mock('../api/reports', () => api)

import { useReportModalStore } from './reportModalStore'
import { useSalinhaReportsStore } from './salinhaReportsStore'
import { useServerReportsStore } from './serverReportsStore'

describe('stores de denúncias', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useReportModalStore.getState().close()
    useServerReportsStore.setState({ byServer: {}, openCount: {} })
    useSalinhaReportsStore.setState({ canManage: false, summaryLoaded: false, openCount: 0, reports: null })
  })

  it('reportModalStore abre mensagem/perfil e fecha', () => {
    useReportModalStore.getState().openMessage({
      messageId: 'm1',
      authorId: 'u2',
      authorName: 'Ana',
      serverId: 's1'
    })
    expect(useReportModalStore.getState().target?.kind).toBe('message')
    useReportModalStore.getState().close()
    expect(useReportModalStore.getState().target).toBeNull()
  })

  it('serverReportsStore carrega fila, contagem e atualiza ao resolver', async () => {
    const rep = {
      id: 'r1',
      target_type: 'message',
      destination: 'server',
      status: 'open',
      category: 'harassment',
      details: '',
      reporter_id: 'u1',
      evidence_snapshot: {},
      resolution_note: '',
      created_at: '2026-12-14T10:00:00Z'
    }
    api.fetchServerReports.mockResolvedValue([rep])
    api.fetchServerReportsCount.mockResolvedValue({ open_count: 1 })
    api.resolveServerReport.mockResolvedValue({ ...rep, status: 'resolved', resolution_note: 'feito' })

    await useServerReportsStore.getState().load('s1', { status: 'open' })
    await useServerReportsStore.getState().loadCount('s1')
    expect(useServerReportsStore.getState().byServer['s1']).toHaveLength(1)
    expect(useServerReportsStore.getState().openCount['s1']).toBe(1)

    await useServerReportsStore.getState().resolve('s1', 'r1', 'resolved', 'feito')
    expect(useServerReportsStore.getState().byServer['s1']).toEqual([])
    expect(useServerReportsStore.getState().openCount['s1']).toBe(0)
  })

  it('salinhaReportsStore carrega resumo, lista e resolve', async () => {
    const rep = {
      id: 'r2',
      target_type: 'profile',
      destination: 'salinha',
      status: 'open',
      category: 'explicit_avatar',
      details: '',
      reporter_id: 'u1',
      evidence_snapshot: {},
      resolution_note: '',
      created_at: '2026-12-14T10:00:00Z'
    }
    api.fetchSalinhaSummary.mockResolvedValue({ can_manage: true, open_count: 1 })
    api.fetchSalinhaReports.mockResolvedValue([rep])
    api.resolveSalinhaReport.mockResolvedValue({ ...rep, status: 'dismissed' })

    await useSalinhaReportsStore.getState().loadSummary()
    await useSalinhaReportsStore.getState().load({ status: 'open' })
    expect(useSalinhaReportsStore.getState().canManage).toBe(true)
    expect(useSalinhaReportsStore.getState().reports).toHaveLength(1)

    await useSalinhaReportsStore.getState().resolve('r2', 'dismissed', '')
    expect(useSalinhaReportsStore.getState().reports).toEqual([])
    expect(useSalinhaReportsStore.getState().openCount).toBe(0)
  })
})
