import { act, renderHook } from '@testing-library/react-native'
import { useToastStore } from '../../../shared/store/toastStore'
import type { Message } from '../api/messages'
import { DIRECT_CHAT_PERMISSIONS } from '../lib/chatPermissions'
import type { MessageActions } from './useMessageActions'
import { JUMP_HIGHLIGHT_MS, JUMP_NOT_FOUND, useMessageRowActions } from './useMessageRowActions'

const msg = (id: string): Message => ({ id, author_id: 'u', content: id, created_at: '2026-12-01T10:00:00Z' })
const messages = [msg('m3'), msg('m2'), msg('m1')]
const actions = { menuFor: null, replyTo: null, editing: null, openMenu: jest.fn(), openPicker: jest.fn(), toggleReaction: jest.fn() } as unknown as MessageActions

beforeEach(() => {
  jest.useFakeTimers()
  useToastStore.setState({ current: null })
})
afterEach(() => jest.useRealTimers())

describe('useMessageRowActions', () => {
  it('ir para a original: rola até ela e destaca por um tempo', async () => {
    const scrollToIndex = jest.fn()
    const listRef = { current: { scrollToIndex } as never }
    const { result } = await renderHook(() => useMessageRowActions({ messages, actions, permissions: DIRECT_CHAT_PERMISSIONS, meId: 'eu', listRef }))
    await act(async () => result.current.jumpTo('m1'))
    expect(scrollToIndex).toHaveBeenCalledWith({ index: 2, viewPosition: 0.5, animated: true })
    expect(result.current.highlightedId).toBe('m1')
    await act(async () => jest.advanceTimersByTime(JUMP_HIGHLIGHT_MS))
    expect(result.current.highlightedId).toBeNull()
  })

  it('original fora da lista carregada: avisa como o desktop', async () => {
    const listRef = { current: null }
    const { result } = await renderHook(() => useMessageRowActions({ messages, actions, permissions: DIRECT_CHAT_PERMISSIONS, meId: 'eu', listRef }))
    await act(async () => result.current.jumpTo('antiga'))
    expect(useToastStore.getState().current?.text).toBe(JUMP_NOT_FOUND)
  })

  it('a mensagem com o menu aberto fica em destaque; findMessage acha pelo id', async () => {
    const listRef = { current: null }
    const open = { ...actions, menuFor: msg('m2') } as MessageActions
    const { result } = await renderHook(() => useMessageRowActions({ messages, actions: open, permissions: DIRECT_CHAT_PERMISSIONS, meId: 'eu', listRef }))
    expect(result.current.highlightedId).toBe('m2')
    expect(result.current.findMessage('m3')?.id).toBe('m3')
  })
})
