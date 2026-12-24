const mockGetCard = jest.fn()
jest.mock('../api/serverProfile', () => ({ getServerCard: (...args: unknown[]) => mockGetCard(...args) }))

import { PROFILE_REFRESH_MS, resetServerProfileRequests, useServerProfileStore } from './serverProfileStore'

const profile = { description: 'oi' }

beforeEach(() => {
  mockGetCard.mockReset()
  resetServerProfileRequests()
  useServerProfileStore.setState({ byServer: {} })
})

describe('serverProfileStore', () => {
  it('busca uma vez e guarda o perfil de quem é membro', async () => {
    mockGetCard.mockResolvedValue({ locked: false, is_member: true, profile })
    const { load } = useServerProfileStore.getState()
    load('s1')
    load('s1')
    await new Promise((r) => setTimeout(r, 0))
    expect(useServerProfileStore.getState().byServer.s1).toBe(profile)
    expect(mockGetCard).toHaveBeenCalledTimes(1)
  })

  it('volta a buscar depois do prazo (evento perdido numa queda de conexão)', async () => {
    jest.useFakeTimers()
    mockGetCard.mockResolvedValue({ locked: false, is_member: true, profile })
    const { load } = useServerProfileStore.getState()
    load('s1')
    await jest.advanceTimersByTimeAsync(PROFILE_REFRESH_MS - 1)
    load('s1')
    expect(mockGetCard).toHaveBeenCalledTimes(1)
    await jest.advanceTimersByTimeAsync(2)
    load('s1')
    expect(mockGetCard).toHaveBeenCalledTimes(2)
    jest.useRealTimers()
  })

  it('não guarda o perfil de quem está fora', () => {
    useServerProfileStore.getState().setCard('s1', {
      locked: false,
      is_member: false,
      member_count: 1,
      online_count: 0,
      profile: profile as never
    })
    expect(useServerProfileStore.getState().byServer.s1).toBeUndefined()
  })

  it('falhou: pode pedir de novo', async () => {
    mockGetCard.mockRejectedValueOnce(new Error('fora'))
    const { load } = useServerProfileStore.getState()
    load('s1')
    await new Promise((r) => setTimeout(r, 0))
    expect(mockGetCard).toHaveBeenCalledTimes(1)
    await Promise.resolve()
    mockGetCard.mockResolvedValue({ locked: false, is_member: true, profile })
    load('s1')
    await new Promise((r) => setTimeout(r, 0))
    expect(useServerProfileStore.getState().byServer.s1).toBe(profile)
  })
})
