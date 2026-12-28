
jest.mock('../api/palpites', () => ({
  ...jest.requireActual('../api/palpites'),
  fetchPalpites: jest.fn(),
  fetchPoints: jest.fn()
}))
jest.mock('../../../shared/api/realtime', () => ({ onRealtimeReconnect: jest.fn(() => () => {}) }))
jest.mock('../../../shared/api/ws', () => ({ onWsEvent: jest.fn(() => () => {}) }))

import { fetchPalpites, fetchPoints, type PointsView } from '../api/palpites'
import { onRealtimeReconnect } from '../../../shared/api/realtime'
import { onWsEvent } from '../../../shared/api/ws'
import { useCallSessionStore } from '../../call/store/callSessionStore'
import { followCall, startPalpites } from './palpitesLive'
import { usePalpitesStore } from './palpitesStore'

beforeEach(() => {
  usePalpitesStore.getState().reset()
  jest.mocked(fetchPalpites).mockReset().mockResolvedValue({
    enabled: true,
    palpites: [],
    lol_sharers: [],
    tft_sharers: [],
    dota_sharers: [],
    cs2_sharers: [],
    can_moderate: false
  })
})

describe('followCall', () => {
  it('quem vê os palpites carrega a call e esquece ao sair', async () => {
    const forget = followCall('c1', true)
    expect(fetchPalpites).toHaveBeenCalledWith('c1')
    await new Promise((r) => setTimeout(r, 0))
    expect(usePalpitesStore.getState().byCall.c1).toEqual([])
    forget?.()
    expect(usePalpitesStore.getState().byCall.c1).toBeUndefined()
  })

  it('fora da prévia do time (ou deslogado), ou sem call, não busca nada', () => {
    expect(followCall('c1', false)).toBeUndefined()
    expect(followCall(null, true)).toBeUndefined()
    expect(fetchPalpites).not.toHaveBeenCalled()
  })
})

describe('startPalpites', () => {
  const points: PointsView = { enabled: true, points: 1000, min_stake: 5, max_stake: 500, windows: [60, 180], can_play: true, blocked: '' }
  const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0))
  const reconnect = (): void => jest.mocked(onRealtimeReconnect).mock.calls.at(-1)?.[0]()

  beforeEach(() => {
    jest.mocked(fetchPoints).mockReset().mockResolvedValue(points)
    useCallSessionStore.setState({ callId: 'c1' })
  })

  it('aprende ao entrar se a pessoa vê os palpites; a conexão voltou: relê o saldo e a chamada', async () => {
    startPalpites()
    await flush()
    expect(usePalpitesStore.getState().enabled).toBe(true)
    expect(fetchPalpites).not.toHaveBeenCalled()
    reconnect()
    await flush()
    expect(fetchPoints).toHaveBeenCalledTimes(2)
    expect(fetchPalpites).toHaveBeenCalledWith('c1')
  })

  it('fora da prévia do time: não busca a lista e os avisos não mexem em nada', async () => {
    jest.mocked(fetchPoints).mockResolvedValue({ ...points, enabled: false })
    startPalpites()
    reconnect()
    await flush()
    expect(fetchPalpites).not.toHaveBeenCalled()
    jest.mocked(onWsEvent).mock.calls.at(-1)?.[0]({ type: 'palpite:update', payload: { palpite: { id: 'p1', call_id: 'c1' } } })
    expect(usePalpitesStore.getState().byCall).toEqual({})
  })
})
