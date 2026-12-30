import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { CHAT_XP_TOAST_MS, CHAT_XP_WS, chatXpRoomKey, useChatXpToastStore } from './chatXpToastStore'

describe('chatXpToastStore', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useChatXpToastStore.getState().reset()
  })

  afterEach(() => {
    useChatXpToastStore.getState().reset()
    vi.useRealTimers()
  })

  it('monta a chave da sala para canal e conversa', () => {
    expect(chatXpRoomKey({ xp: 5, channel_id: 'c1' })).toBe('channel:c1')
    expect(chatXpRoomKey({ xp: 5, conversation_id: 'd1' })).toBe('conversation:d1')
    expect(chatXpRoomKey({ xp: 5 })).toBeNull()
  })

  it('guarda o ganho da sala e limpa depois do tempo do pulso', () => {
    useChatXpToastStore.getState().handleWsEvent({
      type: CHAT_XP_WS,
      payload: { xp: 5, channel_id: 'c1' }
    })
    expect(useChatXpToastStore.getState().byRoom['channel:c1']?.xp).toBe(5)

    vi.advanceTimersByTime(CHAT_XP_TOAST_MS)
    expect(useChatXpToastStore.getState().byRoom['channel:c1']).toBeUndefined()
  })

  it('ignora eventos inválidos ou de outro tipo', () => {
    useChatXpToastStore.getState().handleWsEvent({ type: 'level:update', payload: { xp: 10 } })
    useChatXpToastStore.getState().handleWsEvent({ type: CHAT_XP_WS, payload: { xp: 0, channel_id: 'c1' } })
    expect(useChatXpToastStore.getState().byRoom).toEqual({})
  })
})
