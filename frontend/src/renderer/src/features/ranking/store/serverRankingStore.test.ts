import { beforeEach, describe, expect, it, vi } from 'vitest'

const fetchServerRanking = vi.fn()
vi.mock('../api/serverRanking', () => ({ fetchServerRanking: (...a: unknown[]) => fetchServerRanking(...a) }))

import { useServerRankingStore } from './serverRankingStore'

beforeEach(() => {
  fetchServerRanking.mockReset()
  useServerRankingStore.setState({ ranking: null, loading: false, error: null })
})

describe('serverRankingStore', () => {
  it('carrega o rank de servidores', async () => {
    fetchServerRanking.mockResolvedValue({ entries: [], mine: [] })
    const p = useServerRankingStore.getState().fetch()
    expect(useServerRankingStore.getState().loading).toBe(true)
    await p
    const s = useServerRankingStore.getState()
    expect(s.loading).toBe(false)
    expect(s.ranking).toEqual({ entries: [], mine: [] })
  })

  it('erro vira mensagem e não apaga o rank anterior', async () => {
    const previous = { entries: [], mine: [] }
    useServerRankingStore.setState({ ranking: previous })
    vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchServerRanking.mockRejectedValue(new Error('rede'))
    await useServerRankingStore.getState().fetch()
    const s = useServerRankingStore.getState()
    expect(s.error).toBe('Não foi possível carregar o rank de servidores.')
    expect(s.ranking).toBe(previous)
  })
})
