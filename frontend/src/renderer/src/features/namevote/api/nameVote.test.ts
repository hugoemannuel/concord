import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../shared/api/client', async (orig) => ({
  ...(await orig<typeof import('../../../shared/api/client')>()),
  request: vi.fn()
}))

import { ApiError, request } from '../../../shared/api/client'
import { fetchNameVote } from './nameVote'

const requestMock = vi.mocked(request)

beforeEach(() => requestMock.mockReset())

describe('fetchNameVote', () => {
  it('devolve a votação', async () => {
    requestMock.mockResolvedValueOnce({ total: 3 })
    expect(await fetchNameVote()).toEqual({ total: 3 })
    expect(requestMock).toHaveBeenCalledWith('/name-vote')
  })

  it('404 (nenhuma votação ligada) vira null', async () => {
    requestMock.mockRejectedValueOnce(new ApiError(404, 'x', 'disabled'))
    expect(await fetchNameVote()).toBeNull()
  })

  it('outros erros sobem', async () => {
    requestMock.mockRejectedValueOnce(new ApiError(500, 'x'))
    await expect(fetchNameVote()).rejects.toBeInstanceOf(ApiError)
  })
})
