jest.mock('../../../shared/api/client', () => ({ request: jest.fn() }))

import { request } from '../../../shared/api/client'
import { deleteConnection, fetchConnections } from './connections'

beforeEach(() => jest.mocked(request).mockReset().mockResolvedValue({}))

describe('api das IAs ligadas', () => {
  it('lê e desliga', async () => {
    await fetchConnections()
    expect(request).toHaveBeenLastCalledWith('/oauth/connections')
    await deleteConnection('c/1')
    expect(request).toHaveBeenLastCalledWith('/oauth/connections/c%2F1', { method: 'DELETE' })
  })
})
