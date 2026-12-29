
jest.mock('../../../shared/api/client', () => ({ request: jest.fn() }))

import { request } from '../../../shared/api/client'
import { deleteCS2Account, fetchCS2Account, saveCS2Account } from './cs2'

beforeEach(() => jest.mocked(request).mockReset())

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
