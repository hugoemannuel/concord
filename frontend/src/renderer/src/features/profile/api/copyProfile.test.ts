import { beforeEach, describe, expect, it, vi } from 'vitest'

const request = vi.hoisted(() => vi.fn(async () => ({ id: 'eu' })))
vi.mock('../../../shared/api/client', () => ({ request }))

import { copyProfile } from './copyProfile'

describe('copyProfile', () => {
  beforeEach(() => request.mockClear())

  it.each([
    ['o perfil global', undefined, { user_id: 'u1' }],
    ['o perfil do servidor', 's1', { user_id: 'u1', server_id: 's1' }]
  ])('pede %s', async (_, serverId, body) => {
    await expect(copyProfile('u1', serverId)).resolves.toEqual({ id: 'eu' })
    const [path, init] = request.mock.calls[0] as unknown as [
      string,
      { method: string; body: string }
    ]
    expect(path).toBe('/users/me/profile/copy')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body)).toEqual(body)
  })
})
