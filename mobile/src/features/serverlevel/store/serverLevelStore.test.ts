const mockFetchServerLevel = jest.fn()
jest.mock('../api/serverLevel', () => ({ fetchServerLevel: (id: string) => mockFetchServerLevel(id) }))

import { useServerLevelStore } from './serverLevelStore'

const progress = { server_id: 's1', level: 2, xp: 300, xp_into_level: 50, xp_for_next: 1000 }

describe('serverLevelStore', () => {
  beforeEach(() => {
    useServerLevelStore.getState().reset()
    mockFetchServerLevel.mockReset()
  })

  it('load guarda o progresso e a semana', async () => {
    mockFetchServerLevel.mockResolvedValue({ ...progress, week: [{ source: 'voz', xp: 30 }] })
    await useServerLevelStore.getState().load('s1')
    expect(useServerLevelStore.getState().byServer.s1).toEqual(progress)
    expect(useServerLevelStore.getState().week.s1).toEqual([{ source: 'voz', xp: 30 }])
  })

  it('load que falha mantém o que já tinha', async () => {
    useServerLevelStore.getState().apply(progress)
    mockFetchServerLevel.mockRejectedValue(new Error('rede'))
    await useServerLevelStore.getState().load('s1')
    expect(useServerLevelStore.getState().byServer.s1).toEqual(progress)
  })

  it('apply troca o progresso do servidor', () => {
    useServerLevelStore.getState().apply(progress)
    useServerLevelStore.getState().apply({ ...progress, xp: 310, xp_into_level: 60 })
    expect(useServerLevelStore.getState().byServer.s1.xp).toBe(310)
  })
})
