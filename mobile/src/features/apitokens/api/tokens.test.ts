
jest.mock('../../../shared/api/client', () => ({ request: jest.fn() }))

import { request } from '../../../shared/api/client'
import { createToken, deleteToken, fetchTokens } from './tokens'

beforeEach(() => jest.mocked(request).mockReset().mockResolvedValue({}))

describe('api dos tokens pessoais', () => {
  it('lê, cria e apaga em /tokens', async () => {
    await fetchTokens()
    expect(request).toHaveBeenLastCalledWith('/tokens')
    const input = { name: 'Backup', scopes: ['perfil.ler'], expires_in_days: 90 }
    await createToken(input)
    expect(request).toHaveBeenLastCalledWith('/tokens', {
      method: 'POST',
      body: JSON.stringify(input)
    })
    await deleteToken('t1')
    expect(request).toHaveBeenLastCalledWith('/tokens/t1', { method: 'DELETE' })
  })
})
