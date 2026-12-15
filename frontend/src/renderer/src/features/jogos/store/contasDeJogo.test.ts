import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../riot/api/riot', () => ({ fetchRiotAccount: vi.fn() }))
vi.mock('../../dota/api/dota', () => ({ fetchDotaAccount: vi.fn() }))

import { fetchDotaAccount } from '../../dota/api/dota'
import { useDotaStore } from '../../dota/store/dotaStore'
import { fetchRiotAccount } from '../../riot/api/riot'
import { useRiotStore } from '../../riot/store/riotStore'
import { loadGameAccounts, resetGameAccounts } from './contasDeJogo'

const riot = { enabled: true, linked: false, riot_id: '', platform: 'br1', platforms: ['br1'] }
const dota = { enabled: true, linked: false, account_id: 0, name: '' }

beforeEach(() => {
  vi.mocked(fetchRiotAccount).mockResolvedValue(riot)
  vi.mocked(fetchDotaAccount).mockResolvedValue(dota)
})

describe('contas de jogo', () => {
  it('carrega a conta de cada jogo e esquece todas ao sair', async () => {
    loadGameAccounts()
    await vi.waitFor(() => {
      expect(useRiotStore.getState().view).toEqual(riot)
      expect(useDotaStore.getState().view).toEqual(dota)
    })
    resetGameAccounts()
    expect(useRiotStore.getState().view).toBeNull()
    expect(useDotaStore.getState().view).toBeNull()
  })
})
