import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { realtime } from '../../../shared/api/realtime'
import { LOST_NOTICE_DELAY_MS, RECONNECTED_NOTICE_MS } from '../../../shared/lib/wsStatus'
import { useConnectionStore } from '../../../shared/store/connectionStore'
import { useNetworkStore } from '../../../shared/store/networkStore'
import { ConnectionBanner } from './ConnectionBanner'

jest.mock('../../../shared/api/realtime', () => ({ realtime: { retryNow: jest.fn() } }))

const event = (e: Parameters<ReturnType<typeof useConnectionStore.getState>['wsEvent']>[0]) => act(async () => useConnectionStore.getState().wsEvent(e))

beforeEach(() => {
  jest.useFakeTimers()
  useConnectionStore.setState(useConnectionStore.getInitialState(), true)
  useNetworkStore.setState({ online: true })
})
afterEach(() => jest.useRealTimers())

describe('ConnectionBanner', () => {
  it('a conexão caiu com o Wi-Fi ligado: avisa depois da tolerância, deixa tentar agora e confirma a volta', async () => {
    await render(<ConnectionBanner />)
    await event({ type: 'connect' })
    await event({ type: 'open' })
    await event({ type: 'lost', planned: false, attempt: 1 })
    expect(screen.queryByRole('alert')).toBeNull()
    await act(async () => jest.advanceTimersByTime(LOST_NOTICE_DELAY_MS + 50))
    expect(screen.getByText('Sem conexão — tentando reconectar… (tentativa 1)')).toBeOnTheScreen()
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar agora' }))
    expect(realtime.retryNow).toHaveBeenCalledTimes(1)
    await event({ type: 'open' })
    await act(async () => jest.advanceTimersByTime(50))
    expect(screen.getByText('Reconectado')).toBeOnTheScreen()
    await act(async () => jest.advanceTimersByTime(RECONNECTED_NOTICE_MS + 50))
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('sem internet no aparelho: diz para conferir a internet', async () => {
    useNetworkStore.setState({ online: false })
    await render(<ConnectionBanner />)
    await event({ type: 'connect' })
    expect(screen.getByText('Você está offline — confira sua internet. O app reconecta sozinho quando ela voltar.')).toBeOnTheScreen()
  })
})
