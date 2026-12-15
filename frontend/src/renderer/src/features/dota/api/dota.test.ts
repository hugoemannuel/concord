import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../shared/api/client', () => ({ request: vi.fn() }))

import { request } from '../../../shared/api/client'
import { deleteDotaAccount, fetchDotaAccount, saveDotaAccount } from './dota'

beforeEach(() => vi.mocked(request).mockReset())

describe('api da conta do Dota', () => {
  it('ler, salvar e apagar', async () => {
    await fetchDotaAccount()
    expect(request).toHaveBeenCalledWith('/dota/conta')
    await saveDotaAccount('86745912')
    expect(request).toHaveBeenCalledWith('/dota/conta', {
      method: 'PUT',
      body: JSON.stringify({ id: '86745912' })
    })
    await deleteDotaAccount()
    expect(request).toHaveBeenCalledWith('/dota/conta', { method: 'DELETE' })
  })
})
