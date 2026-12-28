const mockApi = { fetchSalinhaSummary: jest.fn(), fetchSalinhaReports: jest.fn(), resolveSalinhaReport: jest.fn() }
jest.mock('../api/reports', () => ({
  fetchSalinhaSummary: () => mockApi.fetchSalinhaSummary(),
  fetchSalinhaReports: (f: unknown) => mockApi.fetchSalinhaReports(f),
  resolveSalinhaReport: (...a: unknown[]) => mockApi.resolveSalinhaReport(...a)
}))

import type { ReportItem } from '../api/reports'
import { useSalinhaReportsStore } from './salinhaReportsStore'

const rep = { id: 'r2', target_type: 'profile', destination: 'salinha', status: 'open', category: 'explicit_avatar' } as ReportItem
const state = () => useSalinhaReportsStore.getState()

beforeEach(() => {
  jest.clearAllMocks()
  useSalinhaReportsStore.setState(useSalinhaReportsStore.getInitialState(), true)
})

describe('salinhaReportsStore', () => {
  it('carrega o resumo e a fila; resolver tira da aba e da conta', async () => {
    mockApi.fetchSalinhaSummary.mockResolvedValue({ can_manage: true, open_count: 1 })
    mockApi.fetchSalinhaReports.mockResolvedValue([rep])
    mockApi.resolveSalinhaReport.mockResolvedValue({ ...rep, status: 'dismissed' })
    await state().loadSummary()
    await state().load({ status: 'open' })
    expect(state()).toMatchObject({ openCount: 1, summaryLoaded: true, reports: [rep] })
    await state().resolve('r2', 'dismissed', '')
    expect(state()).toMatchObject({ openCount: 0, reports: [] })
  })

  it('sem rede, a conta não vira "nenhuma em aberto"', async () => {
    mockApi.fetchSalinhaSummary.mockRejectedValue(new Error('rede'))
    await state().loadSummary()
    expect(state().summaryLoaded).toBe(false)
  })

  it('trocar de aba com a busca anterior no ar: a resposta velha não entra na aba nova', async () => {
    let answerOld = (_: ReportItem[]): void => {}
    mockApi.fetchSalinhaReports.mockReturnValueOnce(new Promise((r) => (answerOld = r))).mockResolvedValueOnce([])
    const old = state().load({ status: 'open' })
    await state().load({ status: 'resolved' })
    answerOld([rep])
    await old
    expect(state()).toMatchObject({ reports: [], activeFilter: { status: 'resolved' } })
  })

  it('fechar a tela esquece a fila', async () => {
    mockApi.fetchSalinhaReports.mockResolvedValue([rep])
    await state().load({ status: 'open' })
    state().close()
    expect(state().reports).toBeNull()
  })
})
