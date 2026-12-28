import { act, render, screen } from '@testing-library/react-native'
import { useAuthStore } from '../../auth/store/authStore'
import { readActiveCall, readActiveScreen } from '../lib/callStatsSource'
import { useConnectionQualityStore } from '../store/connectionQualityStore'
import { ConnectionSheet } from './ConnectionSheet'
import { LiveStatsSheet } from './LiveStatsSheet'

jest.mock('react-native-safe-area-context', () => ({ ...jest.requireActual('react-native-safe-area-context'), useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }))
jest.mock('../../../shared/ui/chart/LineChart', () => ({ LineChart: () => null }))
jest.mock('../lib/callStatsSource', () => ({ readActiveCall: jest.fn(), readActiveScreen: jest.fn() }))

const flush = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)))

beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
  useAuthStore.setState({ status: 'signedIn', user: { id: 'me', username: 'eu', display_name: 'Eu', email: 'e@e.co' } })
})
afterEach(() => jest.useRealTimers())

describe('LiveStatsSheet', () => {
  it('lê a cada segundo e para ao fechar', async () => {
    const stat = (bytes: number, timestamp: number) => ({ report: new Map([['v', { type: 'inbound-rtp', kind: 'video', bytesReceived: bytes, timestamp }]]), streamState: 'active', requestedFps: null })
    jest.mocked(readActiveScreen).mockResolvedValueOnce(stat(0, 0)).mockResolvedValue(stat(500_000, 1000))
    const view = await render(<LiveStatsSheet userId="u1" local={false} onClose={jest.fn()} />)
    expect(readActiveScreen).toHaveBeenCalledWith('u1', false)
    await flush(1000)
    expect(screen.getByText('Recebendo')).toBeOnTheScreen()
    expect(screen.getByLabelText('Taxa: 4 Mbps')).toBeOnTheScreen()
    const calls = jest.mocked(readActiveScreen).mock.calls.length
    await view.unmount()
    await flush(3000)
    expect(readActiveScreen).toHaveBeenCalledTimes(calls)
  })
})

describe('ConnectionSheet', () => {
  it('mostra a qualidade, o último ping e a média', async () => {
    const ping = (seconds: number) => new Map([['p', { type: 'candidate-pair', nominated: true, state: 'succeeded', currentRoundTripTime: seconds }]])
    jest.mocked(readActiveCall).mockResolvedValueOnce(ping(0.02)).mockResolvedValue(ping(0.04))
    useConnectionQualityStore.setState({ byUser: { me: 'good' } })
    await render(<ConnectionSheet onClose={jest.fn()} />)
    await flush(2000)
    expect(screen.getByText('Sua conexão está boa.')).toBeOnTheScreen()
    expect(screen.getByLabelText('Último ping: 40 ms')).toBeOnTheScreen()
    expect(screen.getByLabelText('Ping médio: 30 ms')).toBeOnTheScreen()
  })
})
