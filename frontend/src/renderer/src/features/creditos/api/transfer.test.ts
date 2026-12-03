import { beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('../../../shared/api/client', () => ({ request: vi.fn() }))

import { request } from '../../../shared/api/client'
import { createTopUp, createTransfer } from './creditos'

beforeEach(() => vi.mocked(request).mockReset())

describe('api de transferência e presente', () => {
  it('transfere com o corpo da spec', async () => {
    vi.mocked(request).mockResolvedValue({ entry: {}, balance_cents: 700 })
    const input = { to_user_id: 'u2', amount_cents: 300, message: 'valeu', key: 'k-0000001' }
    expect(await createTransfer(input)).toEqual({ entry: {}, balance_cents: 700 })
    expect(request).toHaveBeenLastCalledWith('/creditos/transferencias', {
      method: 'POST',
      body: JSON.stringify(input)
    })
  })

  it('a recarga de presente leva o gift_to', async () => {
    vi.mocked(request).mockResolvedValue({})
    await createTopUp({ amount_cents: 1000, provider: 'stripe', gift_to: 'u2' })
    expect(request).toHaveBeenLastCalledWith('/creditos/recargas', {
      method: 'POST',
      body: JSON.stringify({ amount_cents: 1000, provider: 'stripe', gift_to: 'u2' })
    })
  })
})
