import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../shared/api/client', () => ({ request: vi.fn() }))

import { request } from '../../../shared/api/client'
import { deleteRiotAccount, fetchRiotAccount, saveRiotAccount } from './riot'

beforeEach(() => vi.mocked(request).mockReset().mockResolvedValue({}))

describe('api da conta da Riot', () => {
  it('lê, grava e desvincula em /riot/conta', async () => {
    await fetchRiotAccount()
    expect(request).toHaveBeenLastCalledWith('/riot/conta')
    await saveRiotAccount('Mugis#BR1', 'br1')
    expect(request).toHaveBeenLastCalledWith('/riot/conta', {
      method: 'PUT',
      body: JSON.stringify({ riot_id: 'Mugis#BR1', platform: 'br1' })
    })
    await deleteRiotAccount()
    expect(request).toHaveBeenLastCalledWith('/riot/conta', { method: 'DELETE' })
  })
})
