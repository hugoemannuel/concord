const mockFetchServerRanking = jest.fn()
jest.mock('../api/serverRanking', () => ({ fetchServerRanking: (...a: unknown[]) => mockFetchServerRanking(...a) }))

import { useServerRankingStore } from './serverRankingStore'

beforeEach(() => {
  mockFetchServerRanking.mockReset()
  useServerRankingStore.setState({ ranking: null, loading: false, error: null })
})

describe('serverRankingStore', () => {
  it('carrega o rank de servidores', async () => {
    mockFetchServerRanking.mockResolvedValue({ entries: [], mine: [] })
    const p = useServerRankingStore.getState().fetch()
    expect(useServerRankingStore.getState().loading).toBe(true)
    await p
    expect(useServerRankingStore.getState().ranking).toEqual({ entries: [], mine: [] })
    expect(useServerRankingStore.getState().loading).toBe(false)
  })

  it('erro vira mensagem e não apaga o rank anterior', async () => {
    const previous = { entries: [], mine: [] }
    useServerRankingStore.setState({ ranking: previous })
    jest.spyOn(console, 'error').mockImplementation(() => {})
    mockFetchServerRanking.mockRejectedValue(new Error('rede'))
    await useServerRankingStore.getState().fetch()
    expect(useServerRankingStore.getState().error).toBe('Não foi possível carregar o rank de servidores.')
    expect(useServerRankingStore.getState().ranking).toBe(previous)
  })
})
