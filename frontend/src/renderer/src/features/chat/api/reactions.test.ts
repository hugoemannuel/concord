import { beforeEach, describe, expect, it, vi } from 'vitest'

const request = vi.hoisted(() => vi.fn(async () => undefined))
vi.mock('../../../shared/api/client', () => ({ request }))

import { sendReaction } from './reactions'

describe('sendReaction', () => {
  beforeEach(() => vi.clearAllMocks())

  it('canal: põe e tira pela rota do canal', async () => {
    await sendReaction('channel:c1', 'm1', '👍', 'normal')
    expect(request).toHaveBeenLastCalledWith('/channels/c1/messages/m1/reactions', {
      method: 'POST',
      body: JSON.stringify({ emoji: '👍', super: false })
    })
    await sendReaction('channel:c1', 'm1', '👍', null)
    expect(request).toHaveBeenLastCalledWith(
      `/channels/c1/messages/m1/reactions?emoji=${encodeURIComponent('👍')}`,
      { method: 'DELETE' }
    )
  })

  it('DM e grupo: pela rota da conversa', async () => {
    await sendReaction('conversation:d1', 'm1', '🔥', 'super')
    expect(request).toHaveBeenLastCalledWith(
      '/conversations/d1/messages/m1/reactions',
      { method: 'POST', body: JSON.stringify({ emoji: '🔥', super: true }) }
    )
  })
})
