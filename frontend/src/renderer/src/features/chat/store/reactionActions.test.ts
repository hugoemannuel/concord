import { beforeEach, describe, expect, it, vi } from 'vitest'

const sendReaction = vi.hoisted(() => vi.fn(async (..._args: unknown[]): Promise<void> => undefined))
vi.mock('../api/reactions', () => ({ sendReaction }))
vi.mock('../../auth/store/authStore', () => ({
  useAuthStore: { getState: () => ({ user: { id: 'me' } }) }
}))
vi.mock('./chatStore', async () => {
  const { create } = await import('zustand')
  return { useChatStore: create(() => ({ messagesByRoom: {} })) }
})

import type { Message, ReactionSummary } from '../api/messages'
import { useChatStore } from './chatStore'
import { toggleReaction } from './reactionActions'

const ROOM = 'channel:c1'

const open = (reactions: ReactionSummary[]): void =>
  useChatStore.setState({
    messagesByRoom: { [ROOM]: [{ id: 'm1', reactions } as Message] }
  })

const shown = (): ReactionSummary[] =>
  useChatStore.getState().messagesByRoom[ROOM][0].reactions ?? []

describe('toggleReaction', () => {
  beforeEach(() => vi.clearAllMocks())

  it('põe na hora e manda ao servidor', async () => {
    open([])
    await toggleReaction(ROOM, 'm1', '👍')
    expect(sendReaction).toHaveBeenCalledWith(ROOM, 'm1', '👍', true)
    expect(shown()).toEqual([{ emoji: '👍', count: 1, user_ids: ['me'] }])
  })

  it('já reagi: tira; se o servidor recusa, volta', async () => {
    open([{ emoji: '👍', count: 2, user_ids: ['me', 'ana'] }])
    sendReaction.mockRejectedValueOnce(new Error('rede'))
    await expect(toggleReaction(ROOM, 'm1', '👍')).rejects.toThrow('rede')
    expect(sendReaction).toHaveBeenCalledWith(ROOM, 'm1', '👍', false)
    expect(shown()[0].user_ids).toContain('me')
  })
})
