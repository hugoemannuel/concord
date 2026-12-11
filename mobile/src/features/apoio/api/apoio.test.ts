const mockRequest = jest.fn()
jest.mock('../../../shared/api/client', () => ({
  ...jest.requireActual('../../../shared/api/client'),
  request: (...args: unknown[]) => mockRequest(...args)
}))
const request = mockRequest

import { ApiError } from '../../../shared/api/client'
import { createDonation, fetchApoio, fetchDonation } from './apoio'

beforeEach(() => request.mockReset())

describe('apoio api', () => {
  it('sem campanha (404) devolve null', async () => {
    request.mockRejectedValueOnce(new ApiError(404, 'x', 'disabled'))
    expect(await fetchApoio()).toBeNull()
  })

  it('outro erro sobe', async () => {
    request.mockRejectedValueOnce(new ApiError(500, 'x'))
    await expect(fetchApoio()).rejects.toBeInstanceOf(ApiError)
  })

  it('pede a campanha, gera e consulta o Pix nas rotas certas', async () => {
    request.mockResolvedValue({})
    await fetchApoio()
    await createDonation(2500)
    await fetchDonation('d/1')
    expect(request.mock.calls).toEqual([
      ['/apoio'],
      ['/apoio/doacoes', { method: 'POST', body: '{"amount_cents":2500}' }],
      ['/apoio/doacoes/d%2F1']
    ])
  })
})
