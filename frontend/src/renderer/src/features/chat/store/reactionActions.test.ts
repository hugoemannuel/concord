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
import { useSuperBurstStore } from './superBurstStore'
import { react } from './reactionActions'

const ROOM = 'channel:c1'

const open = (reactions: ReactionSummary[]): void =>
  useChatStore.setState({
    messagesByRoom: { [ROOM]: [{ id: 'm1', reactions } as Message] }
  })

const shown = (): ReactionSummary[] =>
  useChatStore.getState().messagesByRoom[ROOM][0].reactions ?? []

describe('react', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    useSuperBurstStore.setState({ bursts: [] })
  })

  it('põe na hora e manda ao servidor', async () => {
    open([])
    await react(ROOM, 'm1', '👍')
    expect(sendReaction).toHaveBeenCalledWith(ROOM, 'm1', '👍', 'normal')
    expect(shown()).toEqual([{ emoji: '👍', count: 1, user_ids: ['me'] }])
  })

  it('já reagi: tira; se o servidor recusa, volta', async () => {
    open([{ emoji: '👍', count: 2, user_ids: ['me', 'ana'] }])
    sendReaction.mockRejectedValueOnce(new Error('rede'))
    await expect(react(ROOM, 'm1', '👍')).rejects.toThrow('rede')
    expect(sendReaction).toHaveBeenCalledWith(ROOM, 'm1', '👍', null)
    expect(shown()[0].user_ids).toContain('me')
  })

  it('super por cima da normal: troca, anima uma vez e volta à normal se falhar', async () => {
    open([{ emoji: '👍', count: 1, user_ids: ['me'] }])
    await react(ROOM, 'm1', '👍', 'super')
    expect(sendReaction).toHaveBeenLastCalledWith(ROOM, 'm1', '👍', 'super')
    expect(shown()).toEqual([{ emoji: '👍', count: 1, user_ids: ['me'], super_user_ids: ['me'] }])
    expect(useSuperBurstStore.getState().bursts).toHaveLength(1)

    sendReaction.mockRejectedValueOnce(new Error('rede'))
    await expect(react(ROOM, 'm1', '👍', 'normal')).rejects.toThrow('rede')
    expect(shown()[0].super_user_ids).toEqual(['me'])
  })
})
