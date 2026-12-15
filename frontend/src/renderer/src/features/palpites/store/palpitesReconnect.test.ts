import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../api/palpites', async (orig) => ({
  ...(await orig<typeof import('../api/palpites')>()),
  fetchPoints: vi.fn(),
  fetchPalpites: vi.fn()
}))

import { useConnectionStore } from '../../../shared/store/connectionStore'
import { fetchPalpites, fetchPoints, type PointsView } from '../api/palpites'
import { reloadOnReconnect } from './palpitesReconnect'
import { usePalpitesStore } from './palpitesStore'

const points: PointsView = {
  enabled: true,
  points: 1000,
  min_stake: 10,
  max_stake: 500,
  windows: [60, 180, 300, 600],
  can_play: true,
  blocked: ''
}

const ws = (e: Parameters<ReturnType<typeof useConnectionStore.getState>['wsEvent']>[0]): void =>
  useConnectionStore.getState().wsEvent(e)
const flush = (): Promise<void> => new Promise((r) => setTimeout(r, 0))

describe('reloadOnReconnect', () => {
  beforeEach(() => {
    usePalpitesStore.getState().reset()
    vi.mocked(fetchPalpites).mockReset().mockResolvedValue({
      enabled: true,
      palpites: [],
      lol_sharers: [],
      tft_sharers: [],
      dota_sharers: [],
      cs2_sharers: [],
      can_moderate: false
    })
    vi.mocked(fetchPoints).mockReset().mockResolvedValue(points)
    ws({ type: 'connect' })
    ws({ type: 'open' })
  })

  afterEach(() => ws({ type: 'stop' }))

  it('o WS voltou: reaprende se vê os palpites e relê os da call', async () => {
    const stop = reloadOnReconnect(() => 'c1')
    ws({ type: 'lost', planned: false, attempt: 1 })
    expect(fetchPalpites).not.toHaveBeenCalled()
    ws({ type: 'open' })
    await flush()
    expect(fetchPoints).toHaveBeenCalledTimes(1)
    expect(usePalpitesStore.getState().enabled).toBe(true)
    expect(fetchPalpites).toHaveBeenCalledWith('c1')
    stop()
  })

  it('fora da prévia do time: reaprende e não busca a lista', async () => {
    usePalpitesStore.setState({ enabled: true })
    vi.mocked(fetchPoints).mockResolvedValue({ ...points, enabled: false, points: 0 })
    const stop = reloadOnReconnect(() => 'c1')
    ws({ type: 'lost', planned: false, attempt: 1 })
    ws({ type: 'open' })
    await flush()
    expect(usePalpitesStore.getState().enabled).toBe(false)
    expect(fetchPalpites).not.toHaveBeenCalled()
    stop()
  })

  it('sem call: só reaprende, sem buscar lista', async () => {
    const stop = reloadOnReconnect(() => null)
    ws({ type: 'lost', planned: false, attempt: 1 })
    ws({ type: 'open' })
    await flush()
    expect(fetchPalpites).not.toHaveBeenCalled()
    expect(fetchPoints).toHaveBeenCalledTimes(1)
    stop()
  })

  it('desligado, a volta do WS não busca nada', () => {
    const stop = reloadOnReconnect(() => 'c1')
    stop()
    ws({ type: 'lost', planned: false, attempt: 1 })
    ws({ type: 'open' })
    expect(fetchPalpites).not.toHaveBeenCalled()
    expect(fetchPoints).not.toHaveBeenCalled()
  })
})
