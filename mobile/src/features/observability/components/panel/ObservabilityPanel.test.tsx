import { fireEvent, render, screen } from '@testing-library/react-native'
import { ApiError } from '../../../../shared/api/client'
import * as errors from '../../../errorReports/api/errorPanel'
import * as usage from '../../../usage/api/usageReport'
import * as alerts from '../../api/alerts'
import * as lives from '../../api/observability'
import * as server from '../../api/serverReport'
import { ObservabilityPanel } from './ObservabilityPanel'

const mockPush = jest.fn()
jest.mock('expo-router', () => ({ useRouter: () => ({ push: mockPush }) }))
jest.mock('../../../../shared/ui/chart/LineChart', () => ({ LineChart: () => null }))
jest.mock('../../api/alerts')
jest.mock('../../api/observability')
jest.mock('../../api/serverReport')
jest.mock('../../../errorReports/api/errorPanel')
jest.mock('../../../usage/api/usageReport')

const now = Date.now()
const ago = (minutes: number): string => new Date(now - minutes * 60_000).toISOString()

const serverReport: server.ServerReport = {
  from: ago(1440),
  to: ago(0),
  bucket_minutes: 5,
  api: {
    latest: { minute: ago(1), requests: 40, status_5xx: 0, p95_ms: 30, panics: 0, ws_open: 12, goroutines: 80, heap_mb: 40, db_in_use: 2, db_idle: 3, db_max: 16 },
    series: [
      { at: ago(5), minutes: 5, requests: 200, status_4xx: 3, status_5xx: 4, p50_ms: 5, p95_ms: 120, max_ms: 900, panics: 0, ws_open: 12, ws_disconnects: 0, goroutines: 80, heap_mb: 40, db_in_use: 2, db_waits: 7 }
    ],
    routes: [{ route: 'GET /api/channels/:id/messages', requests: 120, status_4xx: 0, status_5xx: 4, avg_ms: 25, p95_ms: 120, max_ms: 900, total_ms: 3000 }]
  },
  host: { latest: null, series: [], tables: [] }
}
const liveReport = { from: '', to: '', bucket_minutes: 5, server: [], lives: [], worst: [], breakdown: {}, events: [], collection_gaps: [] } as unknown as lives.LiveReport
const group: errors.ErrorGroup = {
  fingerprint: 'fp/1',
  source: 'renderer',
  kind: 'TypeError',
  message: 'x is undefined',
  first_seen: ago(600),
  last_seen: ago(5),
  count: 42,
  users: 3,
  versions: ['1.4.2'],
  systems: ['Windows 11'],
  targets: ['desktop'],
  new_in_version: true
}

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(server.fetchServerReport).mockResolvedValue(serverReport)
  jest.mocked(lives.fetchLiveReport).mockResolvedValue(liveReport)
  jest.mocked(errors.getErrorGroups).mockResolvedValue({ from: '', to: '', versions: ['1.4.2'], groups: [group] })
})

describe('ObservabilityPanel', () => {
  it('Servidor: uso do pool é de agora, esperas são do período; o bloco sem dado diz isso', async () => {
    await render(<ObservabilityPanel initialTab="servidor" />)
    expect(await screen.findByLabelText('Pool do banco, 2 de 16, em uso agora')).toBeOnTheScreen()
    expect(screen.getByLabelText('Esperas por conexão, 7, no período')).toBeOnTheScreen()
    expect(screen.getByText('Sem métricas da VPS no período.')).toBeOnTheScreen()
    expect(screen.getByText('GET /api/channels/:id/messages')).toBeOnTheScreen()
    expect(screen.getByText('Nenhum buraco na coleta e nenhum reinício do LiveKit no período.')).toBeOnTheScreen()
  })

  it('quem não é dev vê o recado uma vez só, sem tentar de novo', async () => {
    jest.mocked(server.fetchServerReport).mockRejectedValue(new ApiError(403, 'x'))
    jest.mocked(lives.fetchLiveReport).mockRejectedValue(new ApiError(403, 'x'))
    await render(<ObservabilityPanel initialTab="servidor" />)
    expect(await screen.findAllByText('Só os devs do Salinha veem esta página.')).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull()
  })

  it('Erros: a origem escolhida refaz a busca no período da tela, e tocar abre o grupo', async () => {
    await render(<ObservabilityPanel initialTab="erros" />)
    await screen.findByText('TypeError: x is undefined')
    await fireEvent.press(screen.getByRole('radio', { name: '3 dias' }))
    await fireEvent.press(screen.getByRole('radio', { name: 'Android' }))
    expect(errors.getErrorGroups).toHaveBeenLastCalledWith(3, 'mobile', '')
    await fireEvent.press(await screen.findByRole('button', { name: 'TypeError: x is undefined' }))
    expect(mockPush).toHaveBeenCalledWith('/observabilidade/erro/fp%2F1?dias=3')
  })

  it('Erros: vazio diz se é por causa do filtro', async () => {
    jest.mocked(errors.getErrorGroups).mockResolvedValue({ from: '', to: '', versions: [], groups: [] })
    await render(<ObservabilityPanel initialTab="erros" />)
    expect(await screen.findByText('Nenhum erro no período.')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('radio', { name: 'Servidor' }))
    expect(await screen.findByText('Nenhum erro com esses filtros no período.')).toBeOnTheScreen()
  })

  it('Alertas: disparados, o que se repete e o histórico', async () => {
    const row: alerts.AlertRow = { id: 1, rule_id: 'cpu', title: 'CPU da máquina', channel: 'alert_infra', severity: 'critico', started_at: ago(16), ended_at: null, text: 'CPU em 97%' }
    jest.mocked(alerts.fetchAlertReport).mockResolvedValue({ enabled: true, active: [row], history: [{ ...row, id: 2, ended_at: ago(4), text: 'CPU em 91%' }], last_summary_at: null })
    await render(<ObservabilityPanel initialTab="alertas" />)
    expect(await screen.findByText(/\(há 16 min\)$/)).toBeOnTheScreen()
    expect(screen.getByText('CPU em 91%')).toBeOnTheScreen()
    expect(screen.getByText('12 min')).toBeOnTheScreen()
    expect(screen.getByText('Recorrência')).toBeOnTheScreen()
  })

  it('Uso: os períodos são outros, e grupo pequeno não mostra o número', async () => {
    jest.mocked(usage.fetchUsageReport).mockResolvedValue({
      days: 7,
      through: '2026-12-13',
      signals_since: '2026-12-01',
      floor: 5,
      active: { day: { people: null, before: null }, week: { people: 1200, before: 900 }, month: { people: 3000, before: null } },
      series: [],
      signups: { people: 10, before: 8 },
      cohorts: [],
      platforms: [],
      versions: [],
      features: [{ key: 'gif', source: 'banco', limited: false, status: 'muito', people: 600, share: 50, times: 900, returned: null }]
    })
    await render(<ObservabilityPanel initialTab="erros" />)
    await fireEvent.press(screen.getByRole('radio', { name: '14 dias' }))
    await fireEvent.press(screen.getByRole('tab', { name: 'Uso' }))
    expect(await screen.findByLabelText('No último dia, menos de 5')).toBeOnTheScreen()
    expect(usage.fetchUsageReport).toHaveBeenCalledWith(7)
    expect(screen.queryByRole('radio', { name: '14 dias' })).toBeNull()
    expect(screen.getByText('Muito usadas (1)')).toBeOnTheScreen()
    expect(screen.getByText('600 pessoas · 900 vezes')).toBeOnTheScreen()
  })
})
