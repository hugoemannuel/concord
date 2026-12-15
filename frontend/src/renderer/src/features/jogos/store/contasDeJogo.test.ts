import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../riot/api/riot', () => ({ fetchRiotAccount: vi.fn() }))
vi.mock('../../dota/api/dota', () => ({ fetchDotaAccount: vi.fn() }))
vi.mock('../../cs2/api/cs2', () => ({ fetchCS2Account: vi.fn() }))

import { fetchCS2Account } from '../../cs2/api/cs2'
import { useCS2Store } from '../../cs2/store/cs2Store'
import { fetchDotaAccount } from '../../dota/api/dota'
import { useDotaStore } from '../../dota/store/dotaStore'
import { fetchRiotAccount } from '../../riot/api/riot'
import { useRiotStore } from '../../riot/store/riotStore'
import { loadGameAccounts, resetGameAccounts } from './contasDeJogo'

const riot = { enabled: true, linked: false, riot_id: '', platform: 'br1', platforms: ['br1'] }
const dota = { enabled: true, linked: false, account_id: 0, name: '' }
const cs2 = { enabled: false, linked: false, nickname: '' }

beforeEach(() => {
  vi.mocked(fetchRiotAccount).mockResolvedValue(riot)
  vi.mocked(fetchDotaAccount).mockResolvedValue(dota)
  vi.mocked(fetchCS2Account).mockResolvedValue(cs2)
})

describe('contas de jogo', () => {
  it('carrega a conta de cada jogo e esquece todas ao sair', async () => {
    loadGameAccounts()
    await vi.waitFor(() => {
      expect(useRiotStore.getState().view).toEqual(riot)
      expect(useDotaStore.getState().view).toEqual(dota)
      expect(useCS2Store.getState().view).toEqual(cs2)
    })
    resetGameAccounts()
    expect(useRiotStore.getState().view).toBeNull()
    expect(useDotaStore.getState().view).toBeNull()
    expect(useCS2Store.getState().view).toBeNull()
  })
})
