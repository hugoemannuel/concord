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
    vi.mocked(fetchPalpites)
      .mockReset()
      .mockResolvedValue({ palpites: [], lol_sharers: [], can_moderate: false })
    vi.mocked(fetchPoints).mockReset().mockResolvedValue(points)
    ws({ type: 'connect' })
    ws({ type: 'open' })
  })

  afterEach(() => ws({ type: 'stop' }))

  it('o WS voltou: relê os palpites da call e o saldo já carregado', async () => {
    usePalpitesStore.setState({ points })
    const stop = reloadOnReconnect(() => 'c1')
    ws({ type: 'lost', planned: false, attempt: 1 })
    expect(fetchPalpites).not.toHaveBeenCalled()
    ws({ type: 'open' })
    await flush()
    expect(fetchPalpites).toHaveBeenCalledWith('c1')
    expect(fetchPoints).toHaveBeenCalledTimes(1)
    stop()
  })

  it('sem call, ou com o saldo nunca lido, não busca o que não precisa', () => {
    const stop = reloadOnReconnect(() => null)
    ws({ type: 'lost', planned: false, attempt: 1 })
    ws({ type: 'open' })
    expect(fetchPalpites).not.toHaveBeenCalled()
    expect(fetchPoints).not.toHaveBeenCalled()
    stop()
  })

  it('desligado, a volta do WS não busca nada', () => {
    const stop = reloadOnReconnect(() => 'c1')
    stop()
    ws({ type: 'lost', planned: false, attempt: 1 })
    ws({ type: 'open' })
    expect(fetchPalpites).not.toHaveBeenCalled()
  })
})
