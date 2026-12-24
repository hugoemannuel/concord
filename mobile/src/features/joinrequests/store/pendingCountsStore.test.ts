import { fetchPendingCounts } from '../api/joinRequests'
import { usePendingCountsStore } from './pendingCountsStore'

jest.mock('../api/joinRequests', () => ({ fetchPendingCounts: jest.fn() }))

const state = () => usePendingCountsStore.getState()

describe('pendingCountsStore', () => {
  beforeEach(() => state().reset())

  it('só a última leitura vale; sem rede fica como estava', async () => {
    let late: (v: Record<string, number>) => void = () => {}
    jest
      .mocked(fetchPendingCounts)
      .mockReturnValueOnce(new Promise((r) => (late = r)))
      .mockResolvedValueOnce({ s1: 2 })
      .mockRejectedValueOnce(new Error('x'))
    const first = state().load()
    await state().load()
    late({ s1: 9 })
    await first
    expect(state().counts).toEqual({ s1: 2 })
    await state().load()
    expect(state().counts).toEqual({ s1: 2 })
  })

  it('saiu da conta com uma leitura no ar: a resposta não volta', async () => {
    let late: (v: Record<string, number>) => void = () => {}
    jest.mocked(fetchPendingCounts).mockReturnValueOnce(new Promise((r) => (late = r)))
    const loading = state().load()
    state().reset()
    late({ s1: 1 })
    await loading
    expect(state().counts).toEqual({})
  })
})
