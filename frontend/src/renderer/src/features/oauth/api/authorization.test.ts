import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../shared/api/client', () => ({ request: vi.fn() }))

import { request } from '../../../shared/api/client'
import { decideAuthorization, describeAuthorization } from './authorization'
import type { AuthorizeRequest } from '../lib/authorizeRequest'

const REQUEST = { client_id: 'abc', state: 's' } as AuthorizeRequest

beforeEach(() => vi.mocked(request).mockReset().mockResolvedValue({}))

describe('api do pedido de um programa', () => {
  it('mostra e decide com o pedido inteiro', async () => {
    await describeAuthorization(REQUEST)
    expect(request).toHaveBeenLastCalledWith('/oauth/authorization', {
      method: 'POST',
      body: JSON.stringify(REQUEST)
    })
    await decideAuthorization(REQUEST, true, ['perfil.ler'])
    expect(request).toHaveBeenLastCalledWith('/oauth/authorization/decision', {
      method: 'POST',
      body: JSON.stringify({ ...REQUEST, approve: true, granted: ['perfil.ler'] })
    })
  })
})
