
jest.mock('../../profile/api/users', () => ({ getProfile: jest.fn() }))

import { getProfile } from '../../profile/api/users'
import { fetchBotOnline } from './botOnline'

describe('fetchBotOnline', () => {
  it('online, offline e sem rede (null: a tela não muda)', async () => {
    jest.mocked(getProfile)
      .mockResolvedValueOnce({ status: 'online' } as never)
      .mockResolvedValueOnce({ status: 'offline' } as never)
      .mockRejectedValueOnce(new Error('x'))
    expect([await fetchBotOnline('b'), await fetchBotOnline('b'), await fetchBotOnline('b')]).toEqual([true, false, null])
  })
})
