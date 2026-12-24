import { describe, expect, it, vi } from 'vitest'

vi.mock('../../profile/api/users', () => ({ getProfile: vi.fn() }))

import { getProfile } from '../../profile/api/users'
import { fetchBotOnline } from './botOnline'

describe('fetchBotOnline', () => {
  it('online, offline e sem rede (null: a tela não muda)', async () => {
    vi.mocked(getProfile)
      .mockResolvedValueOnce({ status: 'online' } as never)
      .mockResolvedValueOnce({ status: 'offline' } as never)
      .mockRejectedValueOnce(new Error('x'))
    expect([await fetchBotOnline('b'), await fetchBotOnline('b'), await fetchBotOnline('b')]).toEqual([true, false, null])
  })
})
