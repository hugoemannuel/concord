
jest.mock('../../../shared/api/client', () => ({ request: jest.fn() }))

import { request } from '../../../shared/api/client'
import { deleteDotaAccount, fetchDotaAccount, saveDotaAccount } from './dota'

beforeEach(() => jest.mocked(request).mockReset())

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
