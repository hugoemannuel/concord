import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../shared/api/client', () => ({ request: vi.fn() }))

import { request } from '../../../shared/api/client'
import { deleteConnection, fetchConnections } from './connections'

beforeEach(() => vi.mocked(request).mockReset().mockResolvedValue({}))

describe('api das IAs ligadas', () => {
  it('lê e desliga', async () => {
    await fetchConnections()
    expect(request).toHaveBeenLastCalledWith('/oauth/connections')
    await deleteConnection('c/1')
    expect(request).toHaveBeenLastCalledWith('/oauth/connections/c%2F1', { method: 'DELETE' })
  })
})
