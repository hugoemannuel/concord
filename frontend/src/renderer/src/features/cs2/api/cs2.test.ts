import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../shared/api/client', () => ({ request: vi.fn() }))

import { request } from '../../../shared/api/client'
import { deleteCS2Account, fetchCS2Account, saveCS2Account } from './cs2'

beforeEach(() => vi.mocked(request).mockReset())

describe('api da conta de CS2', () => {
  it('ler, salvar e apagar', async () => {
    await fetchCS2Account()
    expect(request).toHaveBeenCalledWith('/cs2/conta')
    await saveCS2Account('s1mple')
    expect(request).toHaveBeenCalledWith('/cs2/conta', {
      method: 'PUT',
      body: JSON.stringify({ nickname: 's1mple' })
    })
    await deleteCS2Account()
    expect(request).toHaveBeenCalledWith('/cs2/conta', { method: 'DELETE' })
  })
})
