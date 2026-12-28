import { fireEvent, render, screen } from '@testing-library/react-native'
import { ApiError } from '../../../../shared/api/client'
import * as devices from '../../api/deviceReport'
import * as engine from '../../api/engineReport'
import * as lives from '../../api/observability'
import { engineRow } from '../../lib/panel/engineRow.fakes'
import { ObservabilityPanel } from './ObservabilityPanel'

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }))
jest.mock('../../../../shared/ui/chart/LineChart', () => ({ LineChart: () => null }))
jest.mock('../../api/observability')
jest.mock('../../api/deviceReport')
jest.mock('../../api/engineReport')

const session = (over: object) => ({
  id: 's1', username: 'ana', kind: 'transmite', os: 'Windows', gpu: '', target: 'desktop', device: '', network: '', codec: 'H264',
  started_at: '2026-12-20T10:00:00Z', duration_seconds: 120, viewers: 3, cpu_ratio: 0.3, bandwidth_ratio: 0, reasons: [], reconnects: 0, failures: 0,
  fps: null, capture_fps: null, recv_fps: null, codec_ms: null, concealed_pct: null, recv_loss_pct: null, connect_ms: null, ...over
})
const report = {
  from: '', to: '', bucket_minutes: 5, server: [],
  lives: [session({})],
  worst: [session({ id: 'w1', username: 'bia', reasons: ['CPU no limite'] }), session({ id: 'w2', username: 'caio', kind: 'call', concealed_pct: 4 })],
  breakdown: { os: [{ key: 'Windows 11', sessions: 9, people: 4, below_ratio: 0.2, below_ratio_median: 0.1, freezes_per_min: null, software_ratio: null }] },
  events: [{ at: '2026-12-20T10:00:00Z', type: 'conexao_falhou', detail: 'entrando (acesso)', kind: 'call', username: 'caio' }],
  call_events: []
} as unknown as lives.LiveReport

beforeEach(() => {
  jest.clearAllMocks()
  jest.mocked(lives.fetchLiveReport).mockResolvedValue(report)
})

const openTab = (name: string) => fireEvent.press(screen.getByRole('tab', { name }))

describe('abas de relatório da observabilidade', () => {
  it('lives, chamadas, distribuição e eventos saem do mesmo pedido', async () => {
    await render(<ObservabilityPanel initialTab="lives" />)
    expect(await screen.findByText('CPU 30%')).toBeOnTheScreen()
    // A lista única de um servidor antigo é separada: a voz não entra nas lives.
    expect(screen.getByText('bia · Transmitindo')).toBeOnTheScreen()
    expect(screen.queryByText('caio · Call')).toBeNull()

    await openTab('Chamadas')
    expect(screen.getByText('caio · Call')).toBeOnTheScreen()
    expect(screen.getByText('Áudio sintetizado 4%')).toBeOnTheScreen()

    await openTab('Distribuição')
    expect(screen.getByText('20% · med. 10%')).toBeOnTheScreen()

    await openTab('Eventos')
    expect(screen.getByText('Nenhuma queda ou falha de voz no período.')).toBeOnTheScreen()
    expect(screen.getByText('Sem acesso à chamada')).toBeOnTheScreen()
    expect(lives.fetchLiveReport).toHaveBeenCalledTimes(1)
  })

  it('dispositivos: quem está pesado e por quê; seção sem dado diz isso', async () => {
    const worst = { user_id: 'u1', username: 'ana', os: 'Windows', gpu: '', app_version: '1.40.0', target: 'desktop', cpu_app: 18.2, cpu_renderer_call: null, mem_app_mb: null, mem_free_min_mb: null, mem_total_mb: null, lag_p95_ms: null, long_ms_per_min: null, hangs: 1, startup_ms: null, reasons: ['Travadas longas'] }
    jest.mocked(devices.fetchDeviceReport).mockResolvedValue({ from: '', to: '', people: 12, samples: 3400, worst: [worst as devices.DeviceWorstRow], baseline: [], versions: [] })
    await render(<ObservabilityPanel initialTab="dispositivos" />)
    expect(await screen.findByText('12 pessoas · 3.400 linhas no período')).toBeOnTheScreen()
    expect(screen.getByText('CPU do app 18,2% · janela parou 1 vez')).toBeOnTheScreen()
    expect(screen.getByText('Travadas longas')).toBeOnTheScreen()
    expect(screen.getAllByText('Sem dados no período.')).toHaveLength(2)
  })

  it('motor da live: os dois lado a lado, e o que falta fica com travessão', async () => {
    jest.mocked(engine.fetchEngineReport).mockResolvedValue({ from: '', to: '', engines: [engineRow()], encoders: [], gpus: [engineRow({ key: 'RTX 4070' })], versions: [], notes: [{ type: 'motor_caiu', what: 'no ar', reason: 'helper_exit', lives: 3, people: 2 }] })
    await render(<ObservabilityPanel initialTab="motor" />)
    expect(await screen.findByLabelText('Caíram para o Chromium. Motor nativo: 3 de 40 (8%). Chromium: —')).toBeOnTheScreen()
    expect(screen.getByText('O motor fechou sozinho')).toBeOnTheScreen()
  })

  it('sem permissão, só o recado', async () => {
    jest.mocked(engine.fetchEngineReport).mockRejectedValue(new ApiError(403, 'x'))
    await render(<ObservabilityPanel initialTab="motor" />)
    expect(await screen.findByText('Só para devs.')).toBeOnTheScreen()
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).toBeNull()
  })
})
